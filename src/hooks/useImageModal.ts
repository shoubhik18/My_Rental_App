'use client';

import { useState, useEffect, useCallback } from 'react';

interface UseImageModalReturn {
  isOpen: boolean;
  currentIndex: number;
  images: string[];
  title: string;
  openModal: (images: string[], startIndex?: number, title?: string) => void;
  closeModal: () => void;
  goToPrevious: () => void;
  goToNext: () => void;
}

export function useImageModal(): UseImageModalReturn {
  const [isOpen, setIsOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [images, setImages] = useState<string[]>([]);
  const [title, setTitle] = useState('Image Gallery');

  const openModal = (imageList: string[], startIndex = 0, modalTitle = 'Image Gallery') => {
    setImages(imageList);
    setCurrentIndex(startIndex);
    setTitle(modalTitle);
    setIsOpen(true);
  };

  const closeModal = () => {
    setIsOpen(false);
  };

  const goToPrevious = useCallback(() => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  }, [images.length]);

  const goToNext = useCallback(() => {
    setCurrentIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  }, [images.length]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      
      if (e.key === 'Escape') {
        closeModal();
      } else if (e.key === 'ArrowLeft') {
        goToPrevious();
      } else if (e.key === 'ArrowRight') {
        goToNext();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, goToNext, goToPrevious]);

  // Handle custom event for thumbnail navigation
  useEffect(() => {
    const handleImageModalOpen = (e: CustomEvent) => {
      const { images: imageList, startIndex, title: modalTitle } = e.detail;
      openModal(imageList, startIndex, modalTitle);
    };

    window.addEventListener('imageModalOpen', handleImageModalOpen as EventListener);
    return () => window.removeEventListener('imageModalOpen', handleImageModalOpen as EventListener);
  }, []);

  return {
    isOpen,
    currentIndex,
    images,
    title,
    openModal,
    closeModal,
    goToPrevious,
    goToNext,
  };
}
