import { MotionConfig } from 'motion/react'
import { ToastProvider } from './views/components/Toasts'
import EditorPage from './views/pages/EditorPage'

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <EditorPage />
      </ToastProvider>
    </MotionConfig>
  )
}
