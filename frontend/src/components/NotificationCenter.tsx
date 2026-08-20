import React, { useState, useEffect, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { Bell, X, Check, Settings, Trash2, Volume2, VolumeX } from 'lucide-react';

interface Notification {
  id: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR' | 'BILL_CREATED' | 'BILL_OVERDUE' | 'PAYMENT_CONFIRMED' | 'SYSTEM_ALERT';
  title: string;
  message: string;
  data?: unknown;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  category?: 'BILLING' | 'PAYMENT' | 'SYSTEM' | 'USER' | 'SECURITY';
  actionUrl?: string;
  actionText?: string;
  isRead: boolean;
  createdAt: string;
  expiresAt?: string;
  sound?: string;
  icon?: string;
}

interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
  inApp: boolean;
  soundEnabled: boolean;
  desktopNotifications: boolean;
  quietHours?: {
    enabled: boolean;
    start: string;
    end: string;
  };
  categories?: {
    [key: string]: boolean;
  };
}

interface NotificationCenterProps {
  userId: string;
  token: string;
  className?: string;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  userId,
  token,
  className = ''
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [showSettings, setShowSettings] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize WebSocket connection
  useEffect(() => {
    const socket = io(process.env.REACT_APP_WS_URL || 'ws://localhost:3001', {
      auth: {
        token,
        userId
      }
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Connected to notification server');
      socket.emit('authenticate', { token, userId });
    });

    socket.on('notification', (notification: Notification) => {
      setNotifications(prev => [notification, ...prev]);
      setUnreadCount(prev => prev + 1);
      
      // Play sound if enabled
      if (preferences?.soundEnabled && notification.sound) {
        playNotificationSound(notification.sound);
      }
      
      // Show browser notification if enabled
      if (preferences?.desktopNotifications) {
        showBrowserNotification(notification);
      }
    });

    socket.on('notifications', (newNotifications: Notification[]) => {
      setNotifications(prev => [...newNotifications, ...prev]);
      const unreadNew = newNotifications.filter(n => !n.isRead).length;
      setUnreadCount(prev => prev + unreadNew);
    });

    socket.on('unread_count', (count: number) => {
      setUnreadCount(count);
    });

    socket.on('error', (error: unknown) => {
      console.error('Socket error:', error);
    });

    socket.on('disconnect', () => {
      console.log('Disconnected from notification server');
    });

    return () => {
      socket.disconnect();
    };
  }, [userId, token, preferences, playNotificationSound, showBrowserNotification]);

  // Load initial notifications
  useEffect(() => {
    loadNotifications();
    loadPreferences();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- loadNotifications and loadPreferences are plain functions; adding them would re-fetch every render
  }, [userId]);

  // Request notification permission
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const loadNotifications = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/notifications/${userId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (error) {
      console.error('Failed to load notifications:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPreferences = async () => {
    try {
      const response = await fetch(`/api/notifications/preferences/${userId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setPreferences(data);
      }
    } catch (error) {
      console.error('Failed to load preferences:', error);
    }
  };

  const markAsRead = useCallback(async (notificationId: string) => {
    try {
      socketRef.current?.emit('mark_read', notificationId);
      
      setNotifications(prev => 
        prev.map(n => n.id === notificationId ? { ...n, isRead: true } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      socketRef.current?.emit('mark_all_read');
      
      setNotifications(prev => 
        prev.map(n => ({ ...n, isRead: true }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  }, []);

  const deleteNotification = useCallback(async (notificationId: string) => {
    try {
      socketRef.current?.emit('delete_notification', notificationId);
      
      setNotifications(prev => {
        const notification = prev.find(n => n.id === notificationId);
        if (notification && !notification.isRead) {
          setUnreadCount(count => Math.max(0, count - 1));
        }
        return prev.filter(n => n.id !== notificationId);
      });
    } catch (error) {
      console.error('Failed to delete notification:', error);
    }
  }, []);

  const updatePreferences = useCallback(async (newPreferences: Partial<NotificationPreferences>) => {
    try {
      const response = await fetch(`/api/notifications/preferences/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newPreferences)
      });
      
      if (response.ok) {
        const data = await response.json();
        setPreferences(data);
      }
    } catch (error) {
      console.error('Failed to update preferences:', error);
    }
  }, [userId, token]);

  const playNotificationSound = useCallback((soundType: string) => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
    }
    
    // Map sound types to audio files
    const soundMap: { [key: string]: string } = {
      'default': '/sounds/notification-default.mp3',
      'urgent': '/sounds/notification-urgent.mp3',
      'success': '/sounds/notification-success.mp3',
      'warning': '/sounds/notification-warning.mp3',
      'error': '/sounds/notification-error.mp3'
    };
    
    const soundFile = soundMap[soundType] || soundMap['default'];
    audioRef.current.src = soundFile;
    audioRef.current.play().catch(() => {
      // Ignore autoplay errors
    });
  }, []);

  const showBrowserNotification = useCallback((notification: Notification) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      const browserNotification = new Notification(notification.title, {
        body: notification.message,
        icon: notification.icon || '/favicon.ico',
        tag: notification.id,
        requireInteraction: notification.priority === 'URGENT',
        actions: notification.actionText ? [
          {
            action: 'open',
            title: notification.actionText
          }
        ] : []
      });

      browserNotification.onclick = () => {
        window.focus();
        if (notification.actionUrl) {
          window.open(notification.actionUrl, '_blank');
        }
        browserNotification.close();
      };

      // Auto-close after 5 seconds for non-urgent notifications
      if (notification.priority !== 'URGENT') {
        setTimeout(() => {
          browserNotification.close();
        }, 5000);
      }
    }
  }, []);

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT': return 'border-red-500 bg-red-50';
      case 'HIGH': return 'border-orange-500 bg-orange-50';
      case 'MEDIUM': return 'border-yellow-500 bg-yellow-50';
      case 'LOW': return 'border-blue-500 bg-blue-50';
      default: return 'border-gray-300 bg-gray-50';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'SUCCESS': return '✅';
      case 'WARNING': return '⚠️';
      case 'ERROR': return '❌';
      case 'BILL_CREATED': return '📄';
      case 'BILL_OVERDUE': return '⏰';
      case 'PAYMENT_CONFIRMED': return '💰';
      case 'SYSTEM_ALERT': return '🔔';
      default: return 'ℹ️';
    }
  };

  const filteredNotifications = notifications.filter(notification => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !notification.isRead;
    if (filter === 'category') return notification.category === filter;
    return notification.priority === filter;
  });

  return (
    <div className={`relative ${className}`}>
      {/* Notification Bell */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-gray-600 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-lg"
        aria-label={`Notifications ${unreadCount > 0 ? `(${unreadCount} unread)` : ''}`}
      >
        <Bell className="w-6 h-6" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-96 bg-white rounded-lg shadow-xl border border-gray-200 z-50 max-h-96 flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <h3 className="font-semibold text-gray-900">Notifications</h3>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setShowSettings(!showSettings)}
                className="p-1 text-gray-500 hover:text-gray-700 rounded"
                aria-label="Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1 text-gray-500 hover:text-gray-700 rounded"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Settings Panel */}
          {showSettings && preferences && (
            <div className="p-4 border-b border-gray-200 bg-gray-50">
              <h4 className="font-medium text-gray-900 mb-3">Settings</h4>
              <div className="space-y-2">
                <label className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">Sound</span>
                  <button
                    onClick={() => updatePreferences({ soundEnabled: !preferences.soundEnabled })}
                    className={`p-1 rounded ${preferences.soundEnabled ? 'text-blue-600' : 'text-gray-400'}`}
                  >
                    {preferences.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  </button>
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">Desktop Notifications</span>
                  <input
                    type="checkbox"
                    checked={preferences.desktopNotifications}
                    onChange={(e) => updatePreferences({ desktopNotifications: e.target.checked })}
                    className="rounded"
                  />
                </label>
              </div>
            </div>
          )}

          {/* Filter Tabs */}
          <div className="flex items-center space-x-1 p-2 border-b border-gray-200">
            <button
              onClick={() => setFilter('all')}
              className={`px-3 py-1 text-sm rounded ${filter === 'all' ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:text-gray-900'}`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('unread')}
              className={`px-3 py-1 text-sm rounded ${filter === 'unread' ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:text-gray-900'}`}
            >
              Unread
            </button>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="ml-auto px-3 py-1 text-sm text-blue-600 hover:text-blue-700"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Notifications List */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center p-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <Bell className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <p>No notifications</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {filteredNotifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-4 hover:bg-gray-50 transition-colors ${
                      !notification.isRead ? 'bg-blue-50' : ''
                    } ${getPriorityColor(notification.priority)}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="text-lg">{getTypeIcon(notification.type)}</span>
                          <h4 className={`text-sm font-medium text-gray-900 ${
                            !notification.isRead ? 'font-semibold' : ''
                          }`}>
                            {notification.title}
                          </h4>
                        </div>
                        <p className="text-sm text-gray-600 mb-2">{notification.message}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-500">
                            {new Date(notification.createdAt).toLocaleString()}
                          </span>
                          {notification.actionUrl && (
                            <a
                              href={notification.actionUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-blue-600 hover:text-blue-700"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {notification.actionText || 'View'}
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-1 ml-2">
                        {!notification.isRead && (
                          <button
                            onClick={() => markAsRead(notification.id)}
                            className="p-1 text-gray-500 hover:text-green-600 rounded"
                            aria-label="Mark as read"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => deleteNotification(notification.id)}
                          className="p-1 text-gray-500 hover:text-red-600 rounded"
                          aria-label="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hidden audio element */}
      <audio ref={audioRef} preload="auto" />
    </div>
  );
};
