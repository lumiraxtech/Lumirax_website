type DistanceLine = {
  axis: string;
  start: number;
  end: number;
  cross: number;
  fromEdge: number;
  toEdge: number;
  pixels: number;
};

export type DistanceReading = {
  lines: DistanceLine[];
  target?: DOMRect;
  overlap?: { x: number; y: number };
};

function witness(line: DistanceLine, position: number, edge: number) {
  if (edge === line.cross) return null;
  const start = Math.min(edge, line.cross);
  const length = Math.abs(edge - line.cross);
  return <i className="canvas-distance-witness" style={line.axis === "x"
    ? {left:position,top:start,height:length}
    : {left:start,top:position,width:length}}
  />;
}

export function CanvasDistance({ lines, target, overlap }: DistanceReading) {
  const displayWidth = window.frameElement?.getBoundingClientRect().width || innerWidth;
  const labelScale = Math.max(1, Math.min(3, innerWidth / displayWidth));
  const labelPosition = (x: number, y: number) => {
    const inset = Math.min(innerWidth / 2, 36 * labelScale);
    return {
      left:Math.max(inset,Math.min(innerWidth - inset,x)),
      top:Math.max(12 * labelScale,Math.min(innerHeight - 12 * labelScale,y)),
      transform:`translate(-50%, -50%) scale(${labelScale})`,
    };
  };
  return <div className="canvas-distances" aria-hidden="true">
    {target && <i className="canvas-distance-target" style={{
      left:target.left,top:target.top,width:target.width,height:target.height,
    }} />}
    {lines.map(line => {
      const horizontal = line.axis === "x";
      const length = line.end - line.start;
      const middle = (line.start + line.end) / 2;
      return <div key={line.axis} className={`canvas-distance ${line.axis}`}>
        {witness(line,line.start,line.fromEdge)}
        {witness(line,line.end,line.toEdge)}
        <i className="canvas-distance-line" style={horizontal
          ? {left:line.start,top:line.cross,width:length}
          : {left:line.cross,top:line.start,height:length}} />
        <span className="canvas-distance-label" style={labelPosition(
          horizontal ? middle : line.cross + 37 * labelScale,
          horizontal ? line.cross - 13 * labelScale : middle,
        )}>{Math.round(line.pixels * 10) / 10} px</span>
      </div>;
    })}
    {overlap && <span className="canvas-distance-label" style={labelPosition(overlap.x,overlap.y)}>重疊</span>}
  </div>;
}
