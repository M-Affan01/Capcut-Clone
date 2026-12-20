import { AnimatePresence } from 'motion/react'
import { useCallback, useState } from 'react'
import { clearProject, loadProject, useAutosave } from '../../controllers/useAutosave'
import { useEditorController } from '../../controllers/useEditorController'
import { usePlayerController } from '../../controllers/usePlayerController'
import { useShortcuts } from '../../controllers/useShortcuts'
import { useToast } from '../../controllers/useToast'
import { AUDIO_EXT, IMAGE_EXT, VIDEO_EXT } from '../../utils/constants'
import AssetsPanel from '../panels/assets/AssetsPanel'
import ExportModal from '../panels/ExportModal'
import Inspector from '../panels/inspector/Inspector'
import Player from '../panels/Player'
import Timeline from '../panels/timeline/Timeline'
import TopBar from '../panels/TopBar'

export default function EditorPage() {
  const editor = useEditorController()
  const player = usePlayerController({
    clips: editor.doc.clips,
    mediaById: editor.mediaById,
    audios: editor.doc.audios,
  })
  useShortcuts(editor, player)

  const toast = useToast()
  const [projectName, setProjectName] = useState(() => loadProject()?.name ?? 'Untitled project')
  const [exporting, setExporting] = useState(false)
  const [tab, setTab] = useState('media')
  const closeExport = useCallback(() => setExporting(false), [])
  const savedAt = useAutosave(projectName, editor.doc, editor.media)

  const openImport = () => {
    const input = Object.assign(document.createElement('input'), {
      type: 'file',
      accept: [...VIDEO_EXT, ...IMAGE_EXT, ...AUDIO_EXT].join(','),
      multiple: true,
    })
    input.onchange = () => editor.importFiles([...input.files])
    input.click()
  }

  const openExport = () => {
    if (editor.exportBlocker) return toast(editor.exportBlocker, 'info')
    player.pause()
    setExporting(true)
  }

  const newProject = () => {
    if (!window.confirm('Start a new project? The current timeline will be cleared (uploaded files stay on the server).')) return
    clearProject()
    window.location.reload()
  }

  return (
    <div className="editor">
      <TopBar
        name={projectName}
        onRename={setProjectName}
        ratio={editor.doc.canvas.ratio}
        onRatio={(ratio) => editor.dispatch({ type: 'setCanvas', patch: { ratio } })}
        onExport={openExport}
        exportHint={editor.exportBlocker}
        savedAt={savedAt}
        onNew={newProject}
      />
      <AssetsPanel editor={editor} tab={tab} onTab={setTab} />
      <Player engine={player} editor={editor} onImport={openImport} projectName={projectName} />
      <Inspector editor={editor} />
      <Timeline editor={editor} player={player} />

      <AnimatePresence>
        {exporting && <ExportModal editor={editor} projectName={projectName} onClose={closeExport} />}
      </AnimatePresence>
    </div>
  )
}
