import {useRef, useState, type PointerEvent} from "react";
import type {Asset, StudioNode} from "../shared/types";
import type {Api} from "./ProductionStudio";
import {Dialog} from "./Dialogs";
import {NumberField} from "./Fields";

type Crop = {left:number;top:number;width:number;height:number};
type Props = {node:StudioNode;api:Api;close:()=>void;apply:(asset:Asset)=>void};

export function ImageCropDialog({node, api, close, apply}: Props) {
  const [dimensions, setDimensions] = useState({width:0,height:0});
  const [crop, setCrop] = useState<Crop | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const image = useRef<HTMLImageElement>(null);
  const running = useRef(false);
  const start = useRef<{id:number;x:number;y:number;original:Crop | null} | null>(null);
  const selection = crop ?? {left:0, top:0, ...dimensions};
  const canApply = dimensions.width > 0 && (selection.width < dimensions.width || selection.height < dimensions.height);

  function point(event:PointerEvent<HTMLDivElement>) {
    const rect = image.current!.getBoundingClientRect();
    return {
      x:Math.max(0, Math.min(dimensions.width, Math.round((event.clientX - rect.left) / rect.width * dimensions.width))),
      y:Math.max(0, Math.min(dimensions.height, Math.round((event.clientY - rect.top) / rect.height * dimensions.height))),
    };
  }
  function draw(event:PointerEvent<HTMLDivElement>) {
    const origin = start.current;
    if (!origin || origin.id !== event.pointerId) return;
    const {x,y} = point(event);
    if (origin.x === x || origin.y === y) return;
    setCrop({left:Math.min(origin.x,x),top:Math.min(origin.y,y),width:Math.abs(origin.x-x),height:Math.abs(origin.y-y)});
  }
  async function save() {
    if (!canApply || running.current) return;
    setBusy(true);
    running.current = true;
    setError("");
    try {
      const asset = await api("/image-crop", {method:"POST",body:JSON.stringify({
        sourcePath:node.props.src,
        crop:Object.fromEntries(Object.entries(selection).map(([key,value]) => [key,Math.round(value)])),
        name:node.name + "｜裁切"
      })});
      apply(asset);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return <Dialog title="裁切圖片" subtitle="拖出要保留的範圍，也可以輸入精確的像素尺寸。"
    wide close={() => { if (!running.current) close(); }}>
    <div className="dialog-content image-crop-content">
      <div className="image-crop-stage" onPointerDown={event => {
        if (busy || event.button !== 0 || !dimensions.width || start.current) return;
        start.current = {id:event.pointerId,...point(event),original:crop};
        event.currentTarget.setPointerCapture(event.pointerId);
      }} onPointerMove={draw}
        onPointerUp={event => {
          if (event.pointerId !== start.current?.id) return;
          draw(event);
          start.current = null;
        }}
        onLostPointerCapture={event => {
          if (event.pointerId !== start.current?.id) return;
          setCrop(start.current.original);
          start.current = null;
        }}>
        <img ref={image} src={node.props.src} alt={node.props.alt || node.name} draggable={false}
          onError={() => setError("圖片載入失敗")}
          onLoad={event => setDimensions({width:event.currentTarget.naturalWidth,height:event.currentTarget.naturalHeight})}/>
        {crop && <span className="image-crop-selection" aria-hidden="true" style={{
          left:`${crop.left / dimensions.width * 100}%`,top:`${crop.top / dimensions.height * 100}%`,
          width:`${crop.width / dimensions.width * 100}%`,height:`${crop.height / dimensions.height * 100}%`
        }}/>}
      </div>
      {dimensions.width > 0 && <fieldset className="field-grid image-crop-fields" disabled={busy}>
        <NumberField label="左側起點（px）" value={selection.left} min={0} max={dimensions.width-1}
          onChange={left => setCrop({...selection,left,width:Math.min(selection.width,dimensions.width-left)})}/>
        <NumberField label="上方起點（px）" value={selection.top} min={0} max={dimensions.height-1}
          onChange={top => setCrop({...selection,top,height:Math.min(selection.height,dimensions.height-top)})}/>
        <NumberField label="裁切寬度（px）" value={selection.width} min={1} max={dimensions.width-selection.left}
          onChange={width => setCrop({...selection,width})}/>
        <NumberField label="裁切高度（px）" value={selection.height} min={1} max={dimensions.height-selection.top}
          onChange={height => setCrop({...selection,height})}/>
      </fieldset>}
      {error && <p role="alert">{error}</p>}
      <div className="image-crop-actions">
        <button className="small-button" disabled={busy || !crop} onClick={() => setCrop(null)}>重設選取範圍</button>
        <button className="primary-button" disabled={busy || !canApply} onClick={() => void save()}>
          {busy ? "正在裁切…" : "套用裁切"}
        </button>
      </div>
    </div>
  </Dialog>;
}
