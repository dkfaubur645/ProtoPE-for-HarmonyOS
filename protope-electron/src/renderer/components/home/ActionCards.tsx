import { motion } from 'framer-motion'
import { staggerContainerVariants, fadeUpVariants } from '@renderer/lib/motion'
import { ActionCard } from './ActionCard'
import { useHomeActions } from '@renderer/hooks/useHomeActions'

function NewProjectIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-accent">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function OpenProjectIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-accent">
      <path
        d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M14 2v6h6M8 13h8M8 17h5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  )
}

function ExpertIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="text-accent">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    </svg>
  )
}

export function ActionCards() {
  const { handleNewProject, handleOpenProject, handleExpertChat } = useHomeActions()

  const cards = [
    {
      icon: <NewProjectIcon />,
      title: '新建项目',
      description: '从空白开始创建，保存时选择 .protope 文件位置',
      onClick: handleNewProject
    },
    {
      icon: <OpenProjectIcon />,
      title: '打开项目',
      description: '打开 .protope 项目文件，直接开始预览或编辑',
      onClick: handleOpenProject
    },
    {
      icon: <ExpertIcon />,
      title: '专家沟通',
      description: '与 AI 专家对话，获取全维度建议与方案',
      onClick: handleExpertChat
    }
  ]

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-2xl"
    >
      {cards.map((card) => (
        <motion.div key={card.title} variants={fadeUpVariants}>
          <ActionCard
            icon={card.icon}
            title={card.title}
            description={card.description}
            onClick={card.onClick}
          />
        </motion.div>
      ))}
    </motion.div>
  )
}
