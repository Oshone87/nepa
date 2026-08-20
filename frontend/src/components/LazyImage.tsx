import React, { useState, useRef, useEffect } from 'react';
import { optimizeImage } from '../utils/performance';

interface LazyImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  placeholder?: string;
  quality?: number;
  format?: 'webp' | 'avif' | 'jpeg' | 'png';
}

export const LazyImage: React.FC<LazyImageProps> = ({
  src,
  alt,
  width,
  height,
  className = '',
  placeholder,
  quality = 80,
  format = 'webp',
}) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const [, setIsInView] = useState(false);
  const [hasError, setHasError] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;

    // Create intersection observer for lazy loading
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsInView(true);
            
            // Start loading the image
            const optimizedSrc = optimizeImage(src, {
              width,
              height,
              quality,
              format,
            });
            
            img.src = optimizedSrc;
          }
        });
      },
      {
        rootMargin: '50px', // Start loading 50px before it comes into view
        threshold: 0.1,
      }
    );

    observerRef.current.observe(img);

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, [src, width, height, quality, format]);

  const handleLoad = () => {
    setIsLoaded(true);
  };

  const handleError = () => {
    setHasError(true);
  };

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* Placeholder */}
      {!isLoaded && (
        <div
          className="absolute inset-0 bg-gray-200 dark:bg-gray-700 animate-pulse"
          style={{
            width: width ? `${width}px` : '100%',
            height: height ? `${height}px` : '200px',
          }}
        >
          {placeholder && (
            <div className="absolute inset-0 flex items-center justify-center text-gray-400 dark:text-gray-500">
              <span className="text-4xl">{placeholder}</span>
            </div>
          )}
        </div>
      )}

      {/* Actual Image */}
      <img
        ref={imgRef}
        alt={alt}
        width={width}
        height={height}
        onLoad={handleLoad}
        onError={handleError}
        className={`transition-opacity duration-300 ${
          isLoaded ? 'opacity-100' : 'opacity-0'
        } ${hasError ? 'hidden' : ''}`}
        loading="lazy"
        decoding="async"
        style={{
          objectFit: 'cover',
        }}
      />

      {/* Error State */}
      {hasError && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800">
          <div className="text-center">
            <div className="text-4xl text-gray-400 dark:text-gray-500 mb-2">⚠️</div>
            <p className="text-sm text-gray-600 dark:text-gray-400">Failed to load image</p>
          </div>
        </div>
      )}
    </div>
  );
};
