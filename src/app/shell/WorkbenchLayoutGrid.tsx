import type { ReactNode, RefObject } from 'react'
import type { ImperativePanelGroupHandle } from 'react-resizable-panels'
import { useTranslation } from 'react-i18next'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import type { BottomPanelAlignment } from '@/core/plugin-api'
import { cn } from '@/shared/lib/utils'
import { BottomPanel } from './BottomPanel'
import { MainWindowContent } from './MainWindowContent'

interface EdgeSpec {
  default: number
  min: number
  max: number
}

interface EdgeConfig {
  visible: boolean
  spec: EdgeSpec
  content: ReactNode
}

function WorkbenchEdgeHandle({
  visible,
  isFloating,
  onResetLayout,
  resetHint,
}: {
  visible: boolean
  isFloating: boolean
  onResetLayout: () => void
  resetHint: string
}) {
  return (
    <ResizableHandle
      floating={isFloating}
      onDoubleClick={onResetLayout}
      title={resetHint}
      className={cn(!visible && 'hidden')}
    />
  )
}

function WorkbenchEdgePanel({ edge }: { edge: EdgeConfig }) {
  return (
    <ResizablePanel
      defaultSize={edge.spec.default}
      minSize={edge.spec.min}
      maxSize={edge.spec.max}
      className={cn(!edge.visible && 'hidden')}
    >
      {edge.content}
    </ResizablePanel>
  )
}

function WorkbenchBottomSplit({
  topContent,
  saveKey,
  showBottomPanel,
  bottomPanelMaximized,
  restoreLayout,
  isFloating,
  onResetLayout,
  resetHint,
  bottomPanelSpec,
  verticalGroupRef,
}: {
  topContent: ReactNode
  saveKey: string
  showBottomPanel: boolean
  bottomPanelMaximized: boolean
  restoreLayout: boolean
  isFloating: boolean
  onResetLayout: () => void
  resetHint: string
  bottomPanelSpec: EdgeSpec
  verticalGroupRef: RefObject<ImperativePanelGroupHandle | null>
}) {
  if (!showBottomPanel) {
    return <>{topContent}</>
  }
  if (bottomPanelMaximized) {
    return <BottomPanel />
  }
  return (
    <ResizablePanelGroup
      ref={verticalGroupRef}
      direction="vertical"
      autoSaveId={restoreLayout ? saveKey : undefined}
    >
      <ResizablePanel defaultSize={100 - bottomPanelSpec.default} minSize={25}>
        {topContent}
      </ResizablePanel>
      <ResizableHandle
        floating={isFloating}
        onDoubleClick={onResetLayout}
        title={resetHint}
      />
      <ResizablePanel
        defaultSize={bottomPanelSpec.default}
        minSize={bottomPanelSpec.min}
        maxSize={bottomPanelSpec.max}
      >
        <BottomPanel />
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}

function EdgeWithHandle({
  edge,
  handlePosition,
  isFloating,
  onResetLayout,
  resetHint,
}: {
  edge: EdgeConfig
  handlePosition: 'before' | 'after'
  isFloating: boolean
  onResetLayout: () => void
  resetHint: string
}) {
  const handle = (
    <WorkbenchEdgeHandle
      visible={edge.visible}
      isFloating={isFloating}
      onResetLayout={onResetLayout}
      resetHint={resetHint}
    />
  )
  return (
    <>
      {handlePosition === 'before' && handle}
      <WorkbenchEdgePanel edge={edge} />
      {handlePosition === 'after' && handle}
    </>
  )
}

export function WorkbenchLayoutGrid({
  bottomPanelAlignment,
  showBottomPanel,
  bottomPanelMaximized,
  restoreLayout,
  isFloating,
  leftEdge,
  rightEdge,
  bottomPanelSpec,
  mainMinSize,
  horizontalGroupRef,
  verticalGroupRef,
  onResetLayout,
}: {
  bottomPanelAlignment: BottomPanelAlignment
  showBottomPanel: boolean
  bottomPanelMaximized: boolean
  restoreLayout: boolean
  isFloating: boolean
  leftEdge: EdgeConfig
  rightEdge: EdgeConfig
  bottomPanelSpec: EdgeSpec
  mainMinSize: number
  horizontalGroupRef: RefObject<ImperativePanelGroupHandle | null>
  verticalGroupRef: RefObject<ImperativePanelGroupHandle | null>
  onResetLayout: () => void
}) {
  const { t } = useTranslation()
  const resetHint = t('shell.resetLayoutHint')
  const mainDefaultSize = 100 - leftEdge.spec.default - rightEdge.spec.default

  const renderBottom = (topContent: ReactNode, saveKey: string) => (
    <WorkbenchBottomSplit
      topContent={topContent}
      saveKey={saveKey}
      showBottomPanel={showBottomPanel}
      bottomPanelMaximized={bottomPanelMaximized}
      restoreLayout={restoreLayout}
      isFloating={isFloating}
      onResetLayout={onResetLayout}
      resetHint={resetHint}
      bottomPanelSpec={bottomPanelSpec}
      verticalGroupRef={verticalGroupRef}
    />
  )

  if (bottomPanelAlignment === 'left') {
    const leftAndMain = (
      <ResizablePanelGroup
        direction="horizontal"
        autoSaveId={restoreLayout ? 'main-window-left-align-top' : undefined}
      >
        <EdgeWithHandle
          edge={leftEdge}
          handlePosition="after"
          isFloating={isFloating}
          onResetLayout={onResetLayout}
          resetHint={resetHint}
        />
        <ResizablePanel
          defaultSize={100 - leftEdge.spec.default}
          minSize={mainMinSize}
        >
          <MainWindowContent />
        </ResizablePanel>
      </ResizablePanelGroup>
    )
    return (
      <ResizablePanelGroup
        ref={horizontalGroupRef}
        direction="horizontal"
        autoSaveId={restoreLayout ? 'main-window-left-align' : undefined}
      >
        <ResizablePanel defaultSize={100 - rightEdge.spec.default} minSize={40}>
          {renderBottom(leftAndMain, 'main-window-bottom-left')}
        </ResizablePanel>
        <EdgeWithHandle
          edge={rightEdge}
          handlePosition="before"
          isFloating={isFloating}
          onResetLayout={onResetLayout}
          resetHint={resetHint}
        />
      </ResizablePanelGroup>
    )
  }

  if (bottomPanelAlignment === 'right') {
    const mainAndRight = (
      <ResizablePanelGroup
        direction="horizontal"
        autoSaveId={restoreLayout ? 'main-window-right-align-top' : undefined}
      >
        <ResizablePanel
          defaultSize={100 - rightEdge.spec.default}
          minSize={mainMinSize}
        >
          <MainWindowContent />
        </ResizablePanel>
        <EdgeWithHandle
          edge={rightEdge}
          handlePosition="before"
          isFloating={isFloating}
          onResetLayout={onResetLayout}
          resetHint={resetHint}
        />
      </ResizablePanelGroup>
    )
    return (
      <ResizablePanelGroup
        ref={horizontalGroupRef}
        direction="horizontal"
        autoSaveId={restoreLayout ? 'main-window-right-align' : undefined}
      >
        <EdgeWithHandle
          edge={leftEdge}
          handlePosition="after"
          isFloating={isFloating}
          onResetLayout={onResetLayout}
          resetHint={resetHint}
        />
        <ResizablePanel defaultSize={100 - leftEdge.spec.default} minSize={40}>
          {renderBottom(mainAndRight, 'main-window-bottom-right')}
        </ResizablePanel>
      </ResizablePanelGroup>
    )
  }

  const isJustify = bottomPanelAlignment === 'justify'
  const threeColumnRow = (
    <ResizablePanelGroup
      ref={horizontalGroupRef}
      direction="horizontal"
      autoSaveId={restoreLayout ? 'main-window-layout' : undefined}
    >
      <EdgeWithHandle
        edge={leftEdge}
        handlePosition="after"
        isFloating={isFloating}
        onResetLayout={onResetLayout}
        resetHint={resetHint}
      />
      <ResizablePanel defaultSize={mainDefaultSize} minSize={mainMinSize}>
        {isJustify ? (
          <MainWindowContent />
        ) : (
          renderBottom(<MainWindowContent />, 'main-window-bottom-center')
        )}
      </ResizablePanel>
      <EdgeWithHandle
        edge={rightEdge}
        handlePosition="before"
        isFloating={isFloating}
        onResetLayout={onResetLayout}
        resetHint={resetHint}
      />
    </ResizablePanelGroup>
  )

  return isJustify
    ? renderBottom(threeColumnRow, 'main-window-bottom-justify')
    : threeColumnRow
}
