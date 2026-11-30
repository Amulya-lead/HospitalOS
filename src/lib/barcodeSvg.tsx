import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface RealBarcodeSvgProps {
  code: string;
  height?: number;
  className?: string;
  displayValue?: boolean;
}

/**
 * Generates an authentic, standard ISO/IEC 15417 Code 128 barcode.
 * Fully readable by any standard 1D/2D optical barcode scanner, camera, or mobile app.
 */
export const RealBarcodeSvg: React.FC<RealBarcodeSvgProps> = ({
  code,
  height = 44,
  className = 'w-full',
  displayValue = false
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const safeCode = (code || 'HOSP-0000').trim().toUpperCase();

  useEffect(() => {
    if (svgRef.current) {
      try {
        JsBarcode(svgRef.current, safeCode, {
          format: 'CODE128',
          width: 2,
          height: height,
          displayValue: displayValue,
          fontSize: 11,
          font: 'monospace',
          fontOptions: 'bold',
          textMargin: 3,
          margin: 6,
          background: '#ffffff',
          lineColor: '#09150d'
        });
      } catch (err) {
        console.warn('JsBarcode rendering fallback for:', safeCode, err);
      }
    }
  }, [safeCode, height, displayValue]);

  return (
    <svg
      ref={svgRef}
      className={className}
      role="img"
      aria-label={`Code 128 Barcode: ${safeCode}`}
      style={{ minHeight: `${height + 12}px` }}
    />
  );
};
