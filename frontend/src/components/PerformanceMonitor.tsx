import React, { useEffect, useState, useRef } from 'react';
import { PerformanceMonitor, PerformanceMetrics } from '../utils/performance';
import { useTheme } from '../contexts/ThemeContext';

interface PerformanceMonitorProps {
  enabled?: boolean;
  showDetails?: boolean;
  onMetricsUpdate?: (metrics: PerformanceMetrics) => void;
}

export const PerformanceMonitorComponent: React.FC<PerformanceMonitorProps> = ({
  enabled = true,
  showDetails = false,
  onMetricsUpdate,
}) => {
  const { resolvedTheme } = useTheme();
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const monitorRef = useRef<PerformanceMonitor | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!enabled) return;

    // Initialize performance monitor
    monitorRef.current = new PerformanceMonitor();

    // Update metrics every 5 seconds
    const updateMetrics = () => {
      if (monitorRef.current) {
        const currentMetrics = monitorRef.current.getMetrics();
        setMetrics(currentMetrics);
        onMetricsUpdate?.(currentMetrics);
      }
    };

    updateMetrics();
    intervalRef.current = setInterval(updateMetrics, 5000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (monitorRef.current) {
        monitorRef.current.cleanup();
      }
    };
  }, [enabled, onMetricsUpdate]);

  const getScoreColor = (value: number, threshold: number, inverse = false) => {
    const ratio = inverse ? threshold / value : value / threshold;
    if (ratio <= 1) return 'text-green-600';
    if (ratio <= 1.5) return 'text-yellow-600';
    return 'text-red-600';
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatTime = (ms: number) => {
    if (ms < 1000) return `${ms.toFixed(0)}ms`;
    return `${(ms / 1000).toFixed(2)}s`;
  };

  const getPerformanceGrade = (metrics: PerformanceMetrics) => {
    let score = 100;
    
    // FCP: Target <1.8s
    if (metrics.fcp > 1800) score -= 20;
    
    // LCP: Target <2.5s
    if (metrics.lcp > 2500) score -= 20;
    
    // CLS: Target <0.1
    if (metrics.cls > 0.1) score -= 20;
    
    // TTI: Target <3.8s
    if (metrics.tti > 3800) score -= 20;
    
    // Bundle size: Target <1.5MB
    if (metrics.bundleSize > 1.5 * 1024 * 1024) score -= 20;
    
    return Math.max(0, score);
  };

  if (!metrics) return null;

  const grade = getPerformanceGrade(metrics);
  const gradeColor = grade >= 90 ? 'text-green-600' : grade >= 70 ? 'text-yellow-600' : 'text-red-600';

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Performance Indicator */}
      <button
        onClick={() => setIsVisible(!isVisible)}
        className={`p-3 rounded-full shadow-lg transition-all duration-300 ${
          grade >= 90 ? 'bg-green-500' : grade >= 70 ? 'bg-yellow-500' : 'bg-red-500'
        } text-white hover:scale-110`}
        aria-label={`Performance score: ${grade}%`}
      >
        <span className="text-sm font-bold">{grade}%</span>
      </button>

      {/* Detailed Metrics Panel */}
      {isVisible && (
        <div className={`absolute bottom-16 right-0 w-80 p-4 rounded-lg shadow-xl border ${
          resolvedTheme === 'dark' 
            ? 'bg-gray-800 border-gray-700' 
            : 'bg-white border-gray-200'
        }`}>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold">Performance Metrics</h3>
            <button
              onClick={() => setIsVisible(false)}
              className="text-gray-500 hover:text-gray-700"
              aria-label="Close performance panel"
            >
              ✕
            </button>
          </div>

          {/* Overall Score */}
          <div className="mb-4 p-3 rounded bg-gray-50 dark:bg-gray-700">
            <div className="flex justify-between items-center">
              <span className="font-medium">Overall Score</span>
              <span className={`text-2xl font-bold ${gradeColor}`}>{grade}%</span>
            </div>
          </div>

          {/* Core Web Vitals */}
          {showDetails && (
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600 dark:text-gray-400">FCP</span>
                <span className={`text-sm font-medium ${getScoreColor(metrics.fcp, 1800)}`}>
                  {formatTime(metrics.fcp)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600 dark:text-gray-400">LCP</span>
                <span className={`text-sm font-medium ${getScoreColor(metrics.lcp, 2500)}`}>
                  {formatTime(metrics.lcp)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600 dark:text-gray-400">CLS</span>
                <span className={`text-sm font-medium ${getScoreColor(metrics.cls, 0.1)}`}>
                  {metrics.cls.toFixed(3)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600 dark:text-gray-400">TTI</span>
                <span className={`text-sm font-medium ${getScoreColor(metrics.tti, 3800)}`}>
                  {formatTime(metrics.tti)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600 dark:text-gray-400">Bundle Size</span>
                <span className={`text-sm font-medium ${getScoreColor(metrics.bundleSize, 1.5 * 1024 * 1024, true)}`}>
                  {formatBytes(metrics.bundleSize)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600 dark:text-gray-400">Memory Usage</span>
                <span className={`text-sm font-medium ${getScoreColor(metrics.memoryUsage, 50 * 1024 * 1024, true)}`}>
                  {formatBytes(metrics.memoryUsage)}
                </span>
              </div>
            </div>
          )}

          {/* Recommendations */}
          {grade < 90 && (
            <div className="mt-4 p-3 rounded bg-yellow-50 dark:bg-yellow-900/20">
              <h4 className="text-sm font-semibold text-yellow-800 dark:text-yellow-200 mb-2">
                Recommendations
              </h4>
              <ul className="text-xs text-yellow-700 dark:text-yellow-300 space-y-1">
                {metrics.fcp > 1800 && (
                  <li>• Optimize initial CSS and remove render-blocking resources</li>
                )}
                {metrics.lcp > 2500 && (
                  <li>• Compress images and implement lazy loading</li>
                )}
                {metrics.cls > 0.1 && (
                  <li>• Include size attributes for images and videos</li>
                )}
                {metrics.tti > 3800 && (
                  <li>• Reduce JavaScript execution time and implement code splitting</li>
                )}
                {metrics.bundleSize > 1.5 * 1024 * 1024 && (
                  <li>• Implement tree shaking and dynamic imports</li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
