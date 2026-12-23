import React from 'react'
import { FileUp, Image } from 'lucide-react'

export const ChatDragDropOverlay: React.FC<{
  chatTitle: string
  onDragOver: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent, forceType?: 'media' | 'document') => void
}> = ({ chatTitle, onDragOver, onDrop }) => (
  <div className="absolute inset-0 z-50 bg-dark-950/85 backdrop-blur-md flex flex-col items-center justify-center p-6 animate-in fade-in duration-150 select-none">
    <div className="flex flex-col items-center mb-6 pointer-events-none">
      <div className="w-16 h-16 rounded-3xl bg-primary-500/20 border border-primary-500/40 flex items-center justify-center text-primary-400 mb-3 shadow-glow animate-bounce">
        <FileUp className="w-8 h-8" />
      </div>
      <h3 className="text-base font-bold text-white">Drop files here to send</h3>
      <p className="text-xs text-gray-400">to {chatTitle}</p>
    </div>
    <div className="grid grid-cols-2 gap-4 w-full max-w-md">
      <div onDragOver={onDragOver} onDrop={(e) => onDrop(e, 'media')} className="p-6 rounded-3xl border-2 border-dashed border-primary-500/50 bg-primary-500/10 hover:bg-primary-500/20 flex flex-col items-center gap-2 text-center cursor-pointer">
        <Image className="w-8 h-8 text-primary-400" />
        <div className="text-sm font-semibold text-primary-300">Send as Media</div>
        <div className="text-[11px] text-gray-400">Compressed photos &amp; videos</div>
      </div>
      <div onDragOver={onDragOver} onDrop={(e) => onDrop(e, 'document')} className="p-6 rounded-3xl border-2 border-dashed border-accent-cyan/50 bg-accent-cyan/10 hover:bg-accent-cyan/20 flex flex-col items-center gap-2 text-center cursor-pointer">
        <FileUp className="w-8 h-8 text-accent-cyan" />
        <div className="text-sm font-semibold text-accent-cyan">Send as Document</div>
        <div className="text-[11px] text-gray-400">Uncompressed original files</div>
      </div>
    </div>
  </div>
)
