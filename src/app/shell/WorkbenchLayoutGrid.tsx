import { Activity, type ReactNode, type RefObject } from 'react'
import type { ImperativePanelGroupHandle } from 'react-resizable-panels'
import { useTranslation } from 'react-i18next'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import type { BottomPanelAlignment } from '@/core/plugin-api'
import { usePreferences } from '@/core/services/preferences'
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
      <Activity mode={edge.visible ? 'visible' : 'hidden'}>
        {edge.content}
      </Activity>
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
  return (
    <ResizablePanelGroup
      ref={verticalGroupRef}
      direction="vertical"
      autoSaveId={
        restoreLayout && showBottomPanel && !bottomPanelMaximized
          ? saveKey
          : undefined
      }
    >
      <ResizablePanel
        id={`${saveKey}-top`}
        order={1}
        defaultSize={
          showBottomPanel && !bottomPanelMaximized
            ? 100 - bottomPanelSpec.default
            : 100
        }
        minSize={25}
        className={cn(showBottomPanel && bottomPanelMaximized && 'hidden')}
      >
        <Activity
          mode={showBottomPanel && bottomPanelMaximized ? 'hidden' : 'visible'}
        >
          {topContent}
        </Activity>
      </ResizablePanel>
      {showBottomPanel && (
        <>
          {!bottomPanelMaximized && (
            <ResizableHandle
              floating={isFloating}
              onDoubleClick={onResetLayout}
              title={resetHint}
            />
          )}
          <ResizablePanel
            id={`${saveKey}-bottom`}
            order={2}
            defaultSize={bottomPanelMaximized ? 100 : bottomPanelSpec.default}
            minSize={bottomPanelMaximized ? 100 : bottomPanelSpec.min}
            maxSize={bottomPanelMaximized ? 100 : bottomPanelSpec.max}
          >
            <BottomPanel />
          </ResizablePanel>
        </>
      )}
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
  const { data: preferences } = usePreferences()
  const restoreLayout = preferences?.restoreLayout ?? true
  const resetHint = t('shell.resetLayoutHint')
  const mainDefaultSize = 100 - leftEdge.spec.default - rightEdge.spec.default

  const sharedBottomProps = {
    showBottomPanel,
    bottomPanelMaximized,
    restoreLayout,
    isFloating,
    onResetLayout,
    resetHint,
    bottomPanelSpec,
    verticalGroupRef,
  }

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
          <WorkbenchBottomSplit
            {...sharedBottomProps}
            topContent={leftAndMain}
            saveKey="main-window-bottom-left"
          />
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
          <WorkbenchBottomSplit
            {...sharedBottomProps}
            topContent={mainAndRight}
            saveKey="main-window-bottom-right"
          />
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
          <WorkbenchBottomSplit
            {...sharedBottomProps}
            topContent={<MainWindowContent />}
            saveKey="main-window-bottom-center"
          />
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

  return isJustify ? (
    <WorkbenchBottomSplit
      {...sharedBottomProps}
      topContent={threeColumnRow}
      saveKey="main-window-bottom-justify"
    />
  ) : (
    threeColumnRow
  )
}
