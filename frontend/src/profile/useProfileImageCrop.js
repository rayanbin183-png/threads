import { useRef, useState } from 'react';

export function useProfileImageCrop(notify) {
  const [selectedProfileImage, setSelectedProfileImage] = useState('');
  const [cropSource, setCropSource] = useState('');
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const cropStageRef = useRef(null);
  const cropImageRef = useRef(null);
  const cropDragRef = useRef(null);

  function applyProfileCrop() {
    const stage = cropStageRef.current;
    const image = cropImageRef.current;
    if (!stage || !image?.naturalWidth || !image?.naturalHeight) return;
    const size = stage.getBoundingClientRect().width;
    const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight) * cropZoom;
    const sourceSize = size / scale;
    const sourceX = Math.max(
      0,
      Math.min(
        image.naturalWidth - sourceSize,
        image.naturalWidth / 2 - cropOffset.x / scale - sourceSize / 2
      )
    );
    const sourceY = Math.max(
      0,
      Math.min(
        image.naturalHeight - sourceSize,
        image.naturalHeight / 2 - cropOffset.y / scale - sourceSize / 2
      )
    );
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext('2d');
    if (!context) return notify('Your browser could not crop this image. Please try another one.');
    context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, 512, 512);
    setSelectedProfileImage(canvas.toDataURL('image/jpeg', 0.88));
    setCropSource('');
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
  }

  function startCropDrag(event) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    cropDragRef.current = { startX: event.clientX, startY: event.clientY, offset: cropOffset };
  }

  function moveCropDrag(event) {
    const drag = cropDragRef.current;
    const stage = cropStageRef.current;
    const image = cropImageRef.current;
    if (!drag || !stage || !image) return;
    const size = stage.getBoundingClientRect().width;
    const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight) * cropZoom;
    const maxX = Math.max(0, (image.naturalWidth * scale - size) / 2);
    const maxY = Math.max(0, (image.naturalHeight * scale - size) / 2);
    setCropOffset({
      x: Math.max(-maxX, Math.min(maxX, drag.offset.x + event.clientX - drag.startX)),
      y: Math.max(-maxY, Math.min(maxY, drag.offset.y + event.clientY - drag.startY)),
    });
  }

  return {
    selectedProfileImage,
    setSelectedProfileImage,
    cropSource,
    setCropSource,
    cropZoom,
    setCropZoom,
    cropOffset,
    setCropOffset,
    cropStageRef,
    cropImageRef,
    applyProfileCrop,
    startCropDrag,
    moveCropDrag,
    endCropDrag: () => {
      cropDragRef.current = null;
    },
  };
}
