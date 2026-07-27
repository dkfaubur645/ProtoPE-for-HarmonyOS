import { util } from '@kit.ArkTS';
import { huks } from '@kit.UniversalKeystoreKit';
import { cryptoFramework } from '@kit.CryptoArchitectureKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { EncryptedSecretEntry, SecureSecretsStore } from '../model/AIConfigTypes';
import { PreferencesService } from './PreferencesService';

const TAG: string = 'SecureStorageService';
const DOMAIN: number = 0x0000;
const MASTER_KEY_ALIAS: string = 'com.protope.app.api_master_aes';
const SECRETS_STORE_KEY: string = 'secure-secrets';
const SOFTWARE_MASTER_KEY_PREF: string = 'secure-software-master-key-b64';
const DEFAULT_API_KEY_SLOT: string = 'ai_api_key';
const HUKS_KEY_EXISTS_CODE: number = 12000017;
const GCM_NONCE_BYTES: number = 12;
const BACKEND_HUKS: string = 'huks';
const BACKEND_SOFTWARE: string = 'software';

class SecureSecretsStoreRecord {
  entries: EncryptedSecretEntry[] = [];
}

class SoftwareEncryptedPayload {
  nonceB64: string = '';
  cipherB64: string = '';
}

const GCM_AUTH_TAG_BYTES: number = 16;

/** API Key HUKS 加密存储，禁止明文日志（spec §9.6 / .cursorrules） */
export class SecureStorageService {
  private static masterKeyReady: boolean = false;
  private static huksUnavailable: boolean = false;

  static async saveApiKey(plainText: string): Promise<void> {
    if (plainText.length === 0) {
      await SecureStorageService.removeApiKey();
      return;
    }
    const entry = new EncryptedSecretEntry();
    entry.slot = DEFAULT_API_KEY_SLOT;
    if (await SecureStorageService.shouldUseSoftwareBackend()) {
      const encrypted = await SecureStorageService.softwareEncrypt(plainText);
      entry.nonceB64 = encrypted.nonceB64;
      entry.cipherB64 = encrypted.cipherB64;
      entry.backend = BACKEND_SOFTWARE;
    } else {
      await SecureStorageService.ensureMasterKey();
      const nonce = await SecureStorageService.generateNonce();
      const plainBytes = SecureStorageService.stringToBytes(plainText);
      const cipherBytes = await SecureStorageService.encryptBytesHuks(plainBytes, nonce);
      entry.nonceB64 = SecureStorageService.bytesToBase64(nonce);
      entry.cipherB64 = SecureStorageService.bytesToBase64(cipherBytes);
      entry.backend = BACKEND_HUKS;
    }
    await SecureStorageService.upsertEntry(entry);
    hilog.info(DOMAIN, TAG, 'api key saved (encrypted, backend=%{public}s)', entry.backend);
  }

  static async loadApiKey(): Promise<string> {
    const entry = await SecureStorageService.findEntry(DEFAULT_API_KEY_SLOT);
    if (entry === null) {
      return '';
    }
    try {
      if (entry.backend === BACKEND_SOFTWARE || SecureStorageService.huksUnavailable) {
        return await SecureStorageService.softwareDecrypt(entry.nonceB64, entry.cipherB64);
      }
      await SecureStorageService.ensureMasterKey();
      const nonce = SecureStorageService.base64ToBytes(entry.nonceB64);
      const cipher = SecureStorageService.base64ToBytes(entry.cipherB64);
      const plainBytes = await SecureStorageService.decryptBytesHuks(cipher, nonce);
      return SecureStorageService.bytesToString(plainBytes);
    } catch (error) {
      if (entry.backend === BACKEND_HUKS) {
        hilog.warn(DOMAIN, TAG, 'HUKS decrypt failed, key may need re-save on this device');
      } else {
        hilog.warn(DOMAIN, TAG, 'loadApiKey failed, returning empty');
      }
      return '';
    }
  }

  static async hasApiKey(): Promise<boolean> {
    const entry = await SecureStorageService.findEntry(DEFAULT_API_KEY_SLOT);
    return entry !== null && entry.cipherB64.length > 0;
  }

  static async saveNamedSecret(slot: string, plainText: string): Promise<void> {
    if (plainText.length === 0) {
      await SecureStorageService.removeNamedSecret(slot);
      return;
    }
    const entry = new EncryptedSecretEntry();
    entry.slot = slot;
    if (await SecureStorageService.shouldUseSoftwareBackend()) {
      const encrypted = await SecureStorageService.softwareEncrypt(plainText);
      entry.nonceB64 = encrypted.nonceB64;
      entry.cipherB64 = encrypted.cipherB64;
      entry.backend = BACKEND_SOFTWARE;
    } else {
      await SecureStorageService.ensureMasterKey();
      const nonce = await SecureStorageService.generateNonce();
      const plainBytes = SecureStorageService.stringToBytes(plainText);
      const cipherBytes = await SecureStorageService.encryptBytesHuks(plainBytes, nonce);
      entry.nonceB64 = SecureStorageService.bytesToBase64(nonce);
      entry.cipherB64 = SecureStorageService.bytesToBase64(cipherBytes);
      entry.backend = BACKEND_HUKS;
    }
    await SecureStorageService.upsertEntry(entry);
    hilog.info(DOMAIN, TAG, 'named secret saved slot=%{public}s', slot);
  }

  static async loadNamedSecret(slot: string): Promise<string> {
    const entry = await SecureStorageService.findEntry(slot);
    if (entry === null) {
      return '';
    }
    try {
      if (entry.backend === BACKEND_SOFTWARE || SecureStorageService.huksUnavailable) {
        return await SecureStorageService.softwareDecrypt(entry.nonceB64, entry.cipherB64);
      }
      await SecureStorageService.ensureMasterKey();
      const nonce = SecureStorageService.base64ToBytes(entry.nonceB64);
      const cipher = SecureStorageService.base64ToBytes(entry.cipherB64);
      const plainBytes = await SecureStorageService.decryptBytesHuks(cipher, nonce);
      return SecureStorageService.bytesToString(plainBytes);
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'loadNamedSecret failed slot=%{public}s', slot);
      return '';
    }
  }

  static async hasNamedSecret(slot: string): Promise<boolean> {
    const entry = await SecureStorageService.findEntry(slot);
    return entry !== null;
  }

  static async removeNamedSecret(slot: string): Promise<void> {
    const store = await SecureStorageService.loadStore();
    const next: EncryptedSecretEntry[] = [];
    for (let i = 0; i < store.entries.length; i++) {
      if (store.entries[i].slot !== slot) {
        next.push(store.entries[i]);
      }
    }
    store.entries = next;
    await SecureStorageService.saveStore(store);
  }

  static async removeApiKey(): Promise<void> {
    const store = await SecureStorageService.loadStore();
    const next: EncryptedSecretEntry[] = [];
    for (let i = 0; i < store.entries.length; i++) {
      if (store.entries[i].slot !== DEFAULT_API_KEY_SLOT) {
        next.push(store.entries[i]);
      }
    }
    store.entries = next;
    await SecureStorageService.saveStore(store);
    hilog.info(DOMAIN, TAG, 'api key removed');
  }

  private static async shouldUseSoftwareBackend(): Promise<boolean> {
    return true;
  }

  private static async ensureMasterKey(): Promise<void> {
    if (SecureStorageService.masterKeyReady) {
      return;
    }
    const properties: huks.HuksParam[] = [
      { tag: huks.HuksTag.HUKS_TAG_ALGORITHM, value: huks.HuksKeyAlg.HUKS_ALG_AES },
      { tag: huks.HuksTag.HUKS_TAG_KEY_SIZE, value: huks.HuksKeySize.HUKS_AES_KEY_SIZE_256 },
      {
        tag: huks.HuksTag.HUKS_TAG_PURPOSE,
        value: huks.HuksKeyPurpose.HUKS_KEY_PURPOSE_ENCRYPT | huks.HuksKeyPurpose.HUKS_KEY_PURPOSE_DECRYPT
      },
      { tag: huks.HuksTag.HUKS_TAG_DIGEST, value: huks.HuksKeyDigest.HUKS_DIGEST_NONE },
      { tag: huks.HuksTag.HUKS_TAG_PADDING, value: huks.HuksKeyPadding.HUKS_PADDING_NONE },
      { tag: huks.HuksTag.HUKS_TAG_BLOCK_MODE, value: huks.HuksCipherMode.HUKS_MODE_GCM }
    ];
    try {
      await huks.generateKeyItem(MASTER_KEY_ALIAS, { properties: properties });
    } catch (error) {
      const err = error as BusinessError;
      if (err.code !== HUKS_KEY_EXISTS_CODE) {
        hilog.warn(DOMAIN, TAG, 'generateKeyItem failed: %{public}d', err.code);
        throw new Error(`SecureStorage init failed: ${err.code}`);
      }
    }
    SecureStorageService.masterKeyReady = true;
  }

  private static buildCryptProperties(purpose: huks.HuksKeyPurpose, nonce: Uint8Array): huks.HuksParam[] {
    return [
      { tag: huks.HuksTag.HUKS_TAG_ALGORITHM, value: huks.HuksKeyAlg.HUKS_ALG_AES },
      { tag: huks.HuksTag.HUKS_TAG_PURPOSE, value: purpose },
      { tag: huks.HuksTag.HUKS_TAG_BLOCK_MODE, value: huks.HuksCipherMode.HUKS_MODE_GCM },
      { tag: huks.HuksTag.HUKS_TAG_NONCE, value: nonce },
      { tag: huks.HuksTag.HUKS_TAG_DIGEST, value: huks.HuksKeyDigest.HUKS_DIGEST_NONE },
      { tag: huks.HuksTag.HUKS_TAG_PADDING, value: huks.HuksKeyPadding.HUKS_PADDING_NONE }
    ];
  }

  private static async encryptBytesHuks(plainBytes: Uint8Array, nonce: Uint8Array): Promise<Uint8Array> {
    const properties = SecureStorageService.buildCryptProperties(
      huks.HuksKeyPurpose.HUKS_KEY_PURPOSE_ENCRYPT,
      nonce
    );
    const options: huks.HuksOptions = {
      properties: properties,
      inData: plainBytes
    };
    const session = await huks.initSession(MASTER_KEY_ALIAS, options);
    try {
      const finishResult = await huks.finishSession(session.handle, options);
      return finishResult.outData ?? new Uint8Array(0);
    } catch (error) {
      try {
        await huks.abortSession(session.handle, { properties: properties });
      } catch (_abortError) {
        // ignore abort failure
      }
      const err = error as BusinessError;
      throw new Error(`encrypt failed: ${err.code}`);
    }
  }

  private static async decryptBytesHuks(cipher: Uint8Array, nonce: Uint8Array): Promise<Uint8Array> {
    const properties = SecureStorageService.buildCryptProperties(
      huks.HuksKeyPurpose.HUKS_KEY_PURPOSE_DECRYPT,
      nonce
    );
    const options: huks.HuksOptions = {
      properties: properties,
      inData: cipher
    };
    const session = await huks.initSession(MASTER_KEY_ALIAS, options);
    try {
      const finishResult = await huks.finishSession(session.handle, options);
      return finishResult.outData ?? new Uint8Array(0);
    } catch (error) {
      try {
        await huks.abortSession(session.handle, { properties: properties });
      } catch (_abortError) {
        // ignore abort failure
      }
      const err = error as BusinessError;
      throw new Error(`decrypt failed: ${err.code}`);
    }
  }

  private static async getSoftwareSymKey(): Promise<cryptoFramework.SymKey> {
    const generator = cryptoFramework.createSymKeyGenerator('AES256');
    const existing = await PreferencesService.readJson(SOFTWARE_MASTER_KEY_PREF, '');
    if (existing.length > 0) {
      const keyBlob = SecureStorageService.toDataBlob(SecureStorageService.base64ToBytes(existing));
      return await generator.convertKey(keyBlob);
    }
    const symKey = await generator.generateSymKey();
    const encoded = symKey.getEncoded();
    await PreferencesService.writeJson(SOFTWARE_MASTER_KEY_PREF, SecureStorageService.bytesToBase64(encoded.data));
    return symKey;
  }

  private static toDataBlob(bytes: Uint8Array): cryptoFramework.DataBlob {
    const blob: cryptoFramework.DataBlob = { data: bytes };
    return blob;
  }

  private static buildEncryptGcmParams(iv: Uint8Array): cryptoFramework.GcmParamsSpec {
    const params: cryptoFramework.GcmParamsSpec = {
      algName: 'GcmParamsSpec',
      iv: SecureStorageService.toDataBlob(iv),
      aad: SecureStorageService.toDataBlob(new Uint8Array(0)),
      authTag: SecureStorageService.toDataBlob(new Uint8Array(0))
    };
    return params;
  }

  private static buildDecryptGcmParams(iv: Uint8Array, authTag: Uint8Array): cryptoFramework.GcmParamsSpec {
    const params: cryptoFramework.GcmParamsSpec = {
      algName: 'GcmParamsSpec',
      iv: SecureStorageService.toDataBlob(iv),
      aad: SecureStorageService.toDataBlob(new Uint8Array(0)),
      authTag: SecureStorageService.toDataBlob(authTag)
    };
    return params;
  }

  private static splitGcmCipher(cipherWithTag: Uint8Array): cryptoFramework.DataBlob {
    if (cipherWithTag.length <= GCM_AUTH_TAG_BYTES) {
      throw new Error('invalid software cipher');
    }
    const cipherLen = cipherWithTag.length - GCM_AUTH_TAG_BYTES;
    const cipherOnly = new Uint8Array(cipherLen);
    for (let i = 0; i < cipherLen; i++) {
      cipherOnly[i] = cipherWithTag[i];
    }
    return SecureStorageService.toDataBlob(cipherOnly);
  }

  private static extractGcmAuthTag(cipherWithTag: Uint8Array): Uint8Array {
    const start = cipherWithTag.length - GCM_AUTH_TAG_BYTES;
    const authTag = new Uint8Array(GCM_AUTH_TAG_BYTES);
    for (let i = 0; i < GCM_AUTH_TAG_BYTES; i++) {
      authTag[i] = cipherWithTag[start + i];
    }
    return authTag;
  }

  private static async softwareEncrypt(plainText: string): Promise<SoftwareEncryptedPayload> {
    const symKey = await SecureStorageService.getSoftwareSymKey();
    const nonce = await SecureStorageService.generateNonce();
    const cipher = cryptoFramework.createCipher('AES256|GCM|PKCS7');
    const gcmParams = SecureStorageService.buildEncryptGcmParams(nonce);
    await cipher.init(cryptoFramework.CryptoMode.ENCRYPT_MODE, symKey, gcmParams);
    const plainBytes = SecureStorageService.stringToBytes(plainText);
    const plainBlob = SecureStorageService.toDataBlob(plainBytes);
    const result = await cipher.doFinal(plainBlob);
    const payload = new SoftwareEncryptedPayload();
    payload.nonceB64 = SecureStorageService.bytesToBase64(nonce);
    payload.cipherB64 = SecureStorageService.bytesToBase64(result.data);
    return payload;
  }

  private static async softwareDecrypt(nonceB64: string, cipherB64: string): Promise<string> {
    const symKey = await SecureStorageService.getSoftwareSymKey();
    const nonce = SecureStorageService.base64ToBytes(nonceB64);
    const cipherWithTag = SecureStorageService.base64ToBytes(cipherB64);
    const authTag = SecureStorageService.extractGcmAuthTag(cipherWithTag);
    const cipherBlob = SecureStorageService.splitGcmCipher(cipherWithTag);
    const cipher = cryptoFramework.createCipher('AES256|GCM|PKCS7');
    const gcmParams = SecureStorageService.buildDecryptGcmParams(nonce, authTag);
    await cipher.init(cryptoFramework.CryptoMode.DECRYPT_MODE, symKey, gcmParams);
    const result = await cipher.doFinal(cipherBlob);
    return SecureStorageService.bytesToString(result.data);
  }

  private static async generateNonce(): Promise<Uint8Array> {
    const random = cryptoFramework.createRandom();
    const blob = await random.generateRandom(GCM_NONCE_BYTES);
    return blob.data;
  }

  private static async loadStore(): Promise<SecureSecretsStore> {
    const raw = await PreferencesService.readJson(SECRETS_STORE_KEY, '{"entries":[]}');
    return SecureStorageService.parseStore(raw);
  }

  private static async saveStore(store: SecureSecretsStore): Promise<void> {
    await PreferencesService.writeJson(SECRETS_STORE_KEY, SecureStorageService.storeToJson(store));
  }

  private static parseStore(raw: string): SecureSecretsStore {
    const store = new SecureSecretsStore();
    const root: ESObject = JSON.parse(raw) as ESObject;
    const entriesField: ESObject = root['entries'] as ESObject;
    if (entriesField === undefined || entriesField === null) {
      return store;
    }
    const entriesJson: string = JSON.stringify(entriesField);
    const items: ESObject[] = JSON.parse(entriesJson) as ESObject[];
    for (let i = 0; i < items.length; i++) {
      const item: ESObject = items[i] as ESObject;
      const entry = new EncryptedSecretEntry();
      entry.slot = item['slot'] as string;
      entry.nonceB64 = item['nonceB64'] as string;
      entry.cipherB64 = item['cipherB64'] as string;
      const backend = item['backend'] as string;
      entry.backend = backend !== undefined && backend.length > 0 ? backend : BACKEND_HUKS;
      store.entries.push(entry);
    }
    return store;
  }

  private static storeToJson(store: SecureSecretsStore): string {
    const record = new SecureSecretsStoreRecord();
    record.entries = store.entries;
    return JSON.stringify(record);
  }

  private static async findEntry(slot: string): Promise<EncryptedSecretEntry | null> {
    const store = await SecureStorageService.loadStore();
    for (let i = 0; i < store.entries.length; i++) {
      if (store.entries[i].slot === slot) {
        return store.entries[i];
      }
    }
    return null;
  }

  private static async upsertEntry(entry: EncryptedSecretEntry): Promise<void> {
    const store = await SecureStorageService.loadStore();
    let replaced = false;
    for (let i = 0; i < store.entries.length; i++) {
      if (store.entries[i].slot === entry.slot) {
        store.entries[i] = entry;
        replaced = true;
        break;
      }
    }
    if (!replaced) {
      store.entries.push(entry);
    }
    await SecureStorageService.saveStore(store);
  }

  private static stringToBytes(text: string): Uint8Array {
    const encoder = new util.TextEncoder();
    return encoder.encodeInto(text);
  }

  private static bytesToString(bytes: Uint8Array): string {
    const decoder = util.TextDecoder.create('utf-8', { ignoreBOM: true });
    return decoder.decodeToString(bytes, { stream: false });
  }

  private static bytesToBase64(bytes: Uint8Array): string {
    const helper = new util.Base64Helper();
    return helper.encodeToStringSync(bytes);
  }

  private static base64ToBytes(text: string): Uint8Array {
    const helper = new util.Base64Helper();
    return helper.decodeSync(text);
  }
}
