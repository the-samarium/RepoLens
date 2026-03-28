import { useMemo } from 'react';
import { ReactFlow, Controls, Background } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

export function DependencyGraph({ reactFlowData }: { reactFlowData: { nodes: any[]; edges: any[] } }) {
  const defaultNodes = useMemo(() => reactFlowData?.nodes || [], [reactFlowData]);
  const defaultEdges = useMemo(() => reactFlowData?.edges || [], [reactFlowData]);

  if (!defaultNodes.length) {
    return <div className="text-center p-8 text-muted-foreground text-xs">no dependency data</div>;
  }

  return (
    <div className="w-full h-[420px] bg-[#050505] border-t border-border">
      <ReactFlow
        defaultNodes={defaultNodes}
        defaultEdges={defaultEdges}
        fitView
        attributionPosition="bottom-right"
        className="!bg-[#050505]"
      >
        <Controls className="!bg-background !border-border [&_button]:!text-foreground [&_button]:!border-border" />
        <Background gap={16} size={1} color="#14532d" />
      </ReactFlow>
    </div>
  );
}
