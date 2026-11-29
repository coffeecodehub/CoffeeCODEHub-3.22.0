'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import {createPortal} from 'react-dom';
import { mediaUrl } from '../../lib/media';
import { FiX, FiUploadCloud, FiEdit3 } from 'react-icons/fi';
function CropModal({ file, onCancel, onDone, aspect = 16 / 9 }) {
  const [imgSrc,setImgSrc]=useState('');
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [crop, setCrop] = useState(null);
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [decodeError,setDecodeError]=useState('');
  const imageRef = useRef(null);

  useEffect(() => {
    if (!file) {
      setImgSrc('');
      return undefined;
    }
    let active = true;
    const objectUrl = URL.createObjectURL(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (active && typeof reader.result === 'string') {
        setImgSrc(reader.result);
        setDecodeError('');
      }
    };
    reader.onerror = () => {
      if (active) setImgSrc(objectUrl);
    };
    try {
      reader.readAsDataURL(file);
    } catch {
      setImgSrc(objectUrl);
    }
    return () => {
      active = false;
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const initialiseCrop = useCallback(() => {
    const img = imageRef.current;
    if (!img) return;

    const width = img.clientWidth;
    const height = img.clientHeight;
    if (!width || !height) return;

    const cropWidth = Math.min(width, height * aspect);
    const cropHeight = cropWidth / aspect;

    setImageSize({ width, height });
    setCrop({
      x: (width - cropWidth) / 2,
      y: (height - cropHeight) / 2,
      w: cropWidth,
      h: cropHeight
    });
  }, [aspect]);

  useEffect(() => {
    const img = imageRef.current;
    if (!img) return undefined;

    const observer = new ResizeObserver(() => {
      setImageSize({
        width: img.clientWidth,
        height: img.clientHeight
      });
    });

    observer.observe(img);
    return () => observer.disconnect();
  }, [imgSrc]);

  useEffect(() => {
    if (!action) return undefined;

    const move = (event) => {
      setCrop(current => {
        if (!current) return current;

        const dx = event.clientX - action.startX;
        const dy = event.clientY - action.startY;

        if (action.type === 'move') {
          return {
            ...current,
            x: Math.max(0, Math.min(imageSize.width - current.w, action.crop.x + dx)),
            y: Math.max(0, Math.min(imageSize.height - current.h, action.crop.y + dy))
          };
        }

        const maxW = Math.min(
          imageSize.width - current.x,
          (imageSize.height - current.y) * aspect
        );
        const minW = Math.min(80, maxW);
        const nextW = Math.max(minW, Math.min(maxW, action.crop.w + dx));

        return {
          ...current,
          w: nextW,
          h: nextW / aspect
        };
      });
    };

    const stop = () => setAction(null);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
  }, [action, imageSize, aspect]);

  function startMove(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!crop) return;
    setAction({
      type: 'move',
      startX: event.clientX,
      startY: event.clientY,
      crop: { ...crop }
    });
  }

  function startResize(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!crop) return;
    setAction({
      type: 'resize',
      startX: event.clientX,
      startY: event.clientY,
      crop: { ...crop }
    });
  }

  function resetCrop() {
    initialiseCrop();
  }

  function finish() {
    const img = imageRef.current;
    if (!img || !crop || busy || !imageSize.width || !imageSize.height) return;

    setBusy(true);
    const naturalWidth = img.naturalWidth;
    const naturalHeight = img.naturalHeight;
    const scaleX = naturalWidth / imageSize.width;
    const scaleY = naturalHeight / imageSize.height;

    const sx = Math.max(0, Math.round(crop.x * scaleX));
    const sy = Math.max(0, Math.round(crop.y * scaleY));
    const sw = Math.min(naturalWidth - sx, Math.max(1, Math.round(crop.w * scaleX)));
    const sh = Math.min(naturalHeight - sy, Math.max(1, Math.round(crop.h * scaleY)));

    const outW = 1600;
    const outH = Math.round(outW / aspect);
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setBusy(false);
      return;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    canvas.toBlob(blob => {
      if (!blob) {
        setBusy(false);
        return;
      }
      onDone(new File([blob], `cropped-${Date.now()}.webp`, { type: 'image/webp' }));
    }, 'image/webp', 0.9);
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Crop image" className="fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto bg-white rounded-3xl p-5 md:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h3 className="text-xl font-black">Adjust & Crop Image</h3>
            <p className="text-sm text-slate-500 mt-1">
              Your full original image is shown first. Nothing is auto-zoomed or forced to the top. Move and resize the crop area yourself.
            </p>
          </div>
          <button type="button" onClick={onCancel} className="p-2 rounded-full hover:bg-slate-100" aria-label="Close">
            <FiX />
          </button>
        </div>

        <div className="rounded-2xl border bg-slate-950 p-3 md:p-5 overflow-auto flex items-center justify-center min-h-[280px]">
          <div className="relative inline-block max-w-full leading-[0] select-none">
            <img
              ref={imageRef}
              src={imgSrc}
              alt="Original image for cropping"
              draggable="false"
              onLoad={()=>{setDecodeError('');initialiseCrop();}}
              onError={()=>setDecodeError('The browser cannot preview this format. Upload the original for server conversion, or choose JPG / PNG / WebP.')}
              className="block max-w-full max-h-[62vh] w-auto h-auto rounded-lg"
            />

            {crop && (
              <div
                className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.48)] cursor-move"
                style={{
                  left: crop.x,
                  top: crop.y,
                  width: crop.w,
                  height: crop.h,
                  touchAction: 'none'
                }}
                onPointerDown={startMove}
                title="Drag to move crop"
              >
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute left-1/3 top-0 bottom-0 border-l border-white/40" />
                  <div className="absolute left-2/3 top-0 bottom-0 border-l border-white/40" />
                  <div className="absolute top-1/3 left-0 right-0 border-t border-white/40" />
                  <div className="absolute top-2/3 left-0 right-0 border-t border-white/40" />
                </div>

                <button
                  type="button"
                  aria-label="Resize crop"
                  onPointerDown={startResize}
                  className="absolute right-[-7px] bottom-[-7px] w-5 h-5 rounded-full bg-white border-2 border-slate-900 cursor-nwse-resize shadow"
                />
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            <b>Crop ratio:</b> {Math.round(aspect * 100) / 100} · The original image stays visible; crop only what you choose.
          </div>
          <button type="button" onClick={resetCrop} className="px-4 py-2 rounded-xl border text-sm font-bold">
            Reset Crop
          </button>
        </div>

        {decodeError&&<p role="alert" className="mt-4 rounded-xl bg-amber-50 p-4 text-amber-900 text-sm">{decodeError}</p>}
        <div className="flex justify-end flex-wrap gap-3 mt-5">
          <button type="button" disabled={busy} onClick={()=>onDone(file)} className="border px-5 py-2.5 rounded-xl font-bold">Upload original without crop</button>
          <button type="button" onClick={onCancel} className="border px-5 py-2.5 rounded-xl font-bold">
            Cancel
          </button>
          <button
            type="button"
            disabled={busy || !crop}
            onClick={finish}
            className="bg-blue-700 text-white px-5 py-2.5 rounded-xl font-black disabled:opacity-60"
          >
            {busy ? 'Processing...' : 'Use This Crop'}
          </button>
        </div>
      </div>
    </div>, document.body
  );
}

export default function ImageUpload({label,value,onChange,multiple=false,folder='coffeecodehub',aspect=16/9,crop=true,previewAspect}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[cropFile,setCropFile]=useState(null);
 const pending=useRef([]),editing=useRef(null),latest=useRef(value),change=useRef(onChange);latest.current=value;change.current=onChange;
 async function send(file){setBusy(true);setError('');try{const form=new FormData();form.append('file',file);form.append('folder',folder);const r=await api('/media',{method:'POST',body:form,signal:AbortSignal.timeout(45000)});if(!r.url)throw new Error('Upload returned no image URL.');setError('');let next=r.url;if(multiple){next=[...(latest.current||[])];if(editing.current!==null)next[editing.current]=r.url;else next.push(r.url);}latest.current=next;change.current(next);return true;}catch(e){setError(e.status===401?'Your admin session has expired. Sign in again, then retry the upload.':e.message);return false;}finally{editing.current=null;setBusy(false);}}
 async function advance(){const next=pending.current.shift();if(!next)return;if(crop)setCropFile(next);else{if(await send(next))await advance();else pending.current=[];}}
 function choose(e){const files=Array.from(e.target.files||[]);e.target.value='';setError('');if(files.some(f=>(!f.type.startsWith('image/')&&!/\.(jpe?g|png|webp|gif|avif|svg|heic|heif)$/i.test(f.name))||f.size>15*1024*1024)){setError('Choose image files smaller than 15 MB.');return;}pending.current=multiple?files:files.slice(0,1);editing.current=null;advance();}
 async function cropped(file){setCropFile(null);if(await send(file))advance();else pending.current=[];}
 async function recrop(url,index){setBusy(true);setError('');try{const r=await fetch(mediaUrl(url),{signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('Unable to open this image. Choose its original file to crop it again.');const blob=await r.blob();if(!blob.type.startsWith('image/'))throw new Error('This URL is not an image.');editing.current=index;setCropFile(new File([blob],'existing-image',{type:blob.type}));}catch(e){setError(e.message);}finally{setBusy(false);}}
 const list=multiple?(value||[]):value?[value]:[];
 return <>{cropFile&&<CropModal file={cropFile} aspect={aspect} onCancel={()=>{setCropFile(null);pending.current=[];editing.current=null;}} onDone={cropped}/>}<div data-uploading={busy||!!cropFile?'true':undefined} className="md:col-span-2 rounded-2xl border border-dashed border-slate-300 p-4 bg-slate-50/70"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="font-black text-sm">{label}</p><p className="text-xs text-slate-500 mt-1">{crop?'Upload and adjust the framing. Existing images can be cropped again.':'Upload the complete image with transparency preserved.'} Maximum 15 MB. After upload, save this section to publish the change.</p></div><label className="media-upload-button cursor-pointer inline-flex items-center gap-2 bg-slate-950 text-white px-4 py-2.5 rounded-xl text-sm font-bold"><FiUploadCloud/>{busy?'Uploading...':'Choose image'}<input type="file" hidden accept="image/*" multiple={multiple} disabled={busy||!!cropFile} onChange={choose}/></label></div>{error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}<div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">{list.map((url,i)=><div key={`${url}-${i}`} className="relative rounded-xl overflow-hidden border bg-white"><img src={mediaUrl(url)} alt={`${label} ${i+1}`} className="w-full object-contain bg-slate-100" style={{aspectRatio:String(previewAspect||aspect)}} loading="lazy"/>{crop&&<button type="button" disabled={busy} onClick={()=>recrop(url,i)} aria-label="Edit image crop" className="absolute bottom-2 left-2 rounded-lg bg-white px-3 py-2 shadow text-xs font-bold flex items-center gap-1"><FiEdit3/> Crop</button>}<button type="button" disabled={busy} onClick={()=>onChange(multiple?list.filter((_,j)=>j!==i):'')} aria-label="Remove image" className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white text-red-700 flex items-center justify-center shadow"><FiX/></button></div>)}</div></div></>;
}
