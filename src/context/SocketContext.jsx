import { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { API_BASE_URL } from '../config';
import api from '../api/axios';
import toast from 'react-hot-toast';

const SocketContext = createContext();

export const useSocket = () => useContext(SocketContext);

// Classify a notification into a module bucket for Sidebar red circle badges
const classifyNotificationModule = (notif) => {
  if (!notif) return null;
  const link = (notif.link || '').toLowerCase();
  const type = (notif.type || '').toLowerCase();
  const title = (notif.title || '').toLowerCase();
  const msg = (notif.message || '').toLowerCase();

  if (link.includes('/my-agreements')) return 'myAgreements';
  if (link.includes('/e-agreements')) return 'agreements';
  if (link.includes('/my-leaves')) return 'myLeaves';
  if (link.includes('/leaves')) return 'leaves';
  if (link.includes('/announcements')) return 'announcements';
  if (link.includes('/reports')) return 'reports';
  if (link.includes('/tasks')) return 'tasks';
  if (link.includes('/ticket') || link.includes('/support')) return 'tickets';
  if (link.includes('/projects') || link.includes('/client-portal')) return 'projects';
  if (link.includes('/crm') || link.includes('/leads')) return 'crm';
  if (link.includes('/billing') || link.includes('/invoices')) return 'billing';
  if (link.includes('/salary')) return 'payroll';
  if (link.includes('/documents')) return 'documents';

  if (type === 'report_added' || title.includes('report')) return 'reports';
  if (type === 'task_assigned' || type === 'task_updated' || type === 'comment_added' || type === 'task' || msg.includes('task')) {
    return 'tasks';
  }
  if (type === 'ticket' || title.includes('ticket') || msg.includes('ticket')) return 'tickets';
  if (title.includes('agreement') || msg.includes('agreement')) {
    return msg.includes('objection') || title.includes('signed') ? 'agreements' : 'myAgreements';
  }
  if (title.includes('leave') || msg.includes('leave')) {
    return title.includes('approved') || title.includes('rejected') ? 'myLeaves' : 'leaves';
  }
  if (title.includes('announcement') || msg.includes('announcement')) return 'announcements';
  if (title.includes('salary') || msg.includes('payslip')) return 'payroll';

  return 'general';
};

// Map a sidebar route path to a module key
const getModuleKeyForPath = (path) => {
  if (!path) return null;
  const p = path.toLowerCase();
  if (p.includes('/chat')) return 'chats';
  if (p.includes('/team-meeting')) return 'meetings';
  if (p.includes('/my-agreements')) return 'myAgreements';
  if (p.includes('/e-agreements')) return 'agreements';
  if (p.includes('/my-leaves')) return 'myLeaves';
  if (p.includes('/leaves')) return 'leaves';
  if (p.includes('/announcements')) return 'announcements';
  if (p.includes('/reports-center')) return 'reportsCenter';
  if (p.includes('/reports')) return 'reports';
  if (p.includes('/tasks')) return 'tasks';
  if (p.includes('/ticket') || p.includes('/support')) return 'tickets';
  if (p.includes('/projects') || p.includes('/client-portal')) return 'projects';
  if (p.includes('/crm')) return 'crm';
  if (p.includes('/billing') || p.includes('/invoices')) return 'billing';
  if (p.includes('/my-salary-slips') || p.includes('/salary')) return 'payroll';
  if (p.includes('/documents')) return 'documents';
  return null;
};

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const audioRef = useRef(null);

  // Chat unread counters (DB direct unread + transient group unread)
  const [dbUnreadChats, setDbUnreadChats] = useState(0);
  const [unreadGroupChats, setUnreadGroupChats] = useState(0);
  const unreadChatsCount = dbUnreadChats + unreadGroupChats;

  // Legacy + Unified Module Counters
  const [meetingInvitesCount, setMeetingInvitesCount] = useState(0);
  const [moduleBadges, setModuleBadges] = useState({});

  const refreshUnreadChats = useCallback(async () => {
    if (!user?.token) return;
    try {
      const { data } = await api.get('/chat/unread-count');
      if (typeof data?.unreadCount === 'number') {
        setDbUnreadChats(data.unreadCount);
      }
    } catch (err) {
      // ignore silent poll errors
    }
  }, [user?.token]);

  const refreshModuleBadges = useCallback(async () => {
    if (!user?.token) return;
    try {
      const { data } = await api.get('/notifications');
      if (Array.isArray(data)) {
        const counts = {};
        data.forEach((n) => {
          if (!n.isRead) {
            const key = classifyNotificationModule(n);
            if (key) {
              counts[key] = (counts[key] || 0) + 1;
            }
          }
        });
        setModuleBadges(counts);
      }
    } catch (err) {
      // ignore silent poll errors
    }
  }, [user?.token]);

  const clearUnreadChats = useCallback(() => {
    setUnreadGroupChats(0);
    refreshUnreadChats();
  }, [refreshUnreadChats]);

  const clearNewTasks = useCallback(() => {
    setModuleBadges((prev) => ({ ...prev, tasks: 0 }));
  }, []);

  const clearMeetingInvites = useCallback(() => {
    setMeetingInvitesCount(0);
  }, []);

  const clearModuleForPath = useCallback(
    (path) => {
      const key = getModuleKeyForPath(path);
      if (!key) return;
      if (key === 'chats') {
        setUnreadGroupChats(0);
        return;
      }
      if (key === 'meetings') {
        setMeetingInvitesCount(0);
        return;
      }
      setModuleBadges((prev) => {
        if (!prev[key]) return prev;
        return { ...prev, [key]: 0 };
      });
      // Mark matching DB notifications as read in background
      api.put('/notifications/mark-module-read', { modulePath: path }).catch(() => {});
    },
    []
  );

  const getBadgeForPath = useCallback(
    (path) => {
      const key = getModuleKeyForPath(path);
      if (!key) return 0;
      if (key === 'chats') return unreadChatsCount;
      if (key === 'meetings') return meetingInvitesCount;
      return moduleBadges[key] || 0;
    },
    [unreadChatsCount, meetingInvitesCount, moduleBadges]
  );

  useEffect(() => {
    audioRef.current = new Audio(
      'data:audio/mp3;base64,//NExAAAAANIAAAAAExBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq'
    );
    audioRef.current.volume = 0.5;

    if (user && user.token) {
      // Load persisted unread chat & module notification counts on mount
      refreshUnreadChats();
      refreshModuleBadges();

      const newSocket = io(API_BASE_URL, {
        auth: {
          token: user.token,
        },
      });

      newSocket.on('connect', () => {
        refreshUnreadChats();
        refreshModuleBadges();
      });

      // Global notification listener for all modules
      newSocket.on('notification', (notification) => {
        const modKey = classifyNotificationModule(notification);
        if (modKey) {
          setModuleBadges((prev) => ({
            ...prev,
            [modKey]: (prev[modKey] || 0) + 1,
          }));
        }

        if (audioRef.current) {
          audioRef.current.play().catch(() => {});
        }

        if (notification?.message) {
          toast(notification.message, {
            style: {
              background: '#ffffff',
              color: '#0f172a',
              border: '1px solid #e2e8f0',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
              fontSize: '13px',
              fontWeight: 500,
            },
          });
        }
      });

      // Global chat & meeting invite listener
      newSocket.on('receive_message', (message) => {
        const senderId =
          typeof message.sender === 'object' ? message.sender?._id : message.sender;
        // Ignore our own sent messages (e.g. echoed back in group rooms)
        if (senderId && String(senderId) === String(user._id)) {
          return;
        }

        const isMeetingLink =
          message.text &&
          (message.text.includes('team-meeting/') || message.text.includes('Room ID:'));

        if (isMeetingLink) {
          setMeetingInvitesCount((prev) => prev + 1);

          let roomIdMatch = 'unknown';
          if (message.text.includes('Room ID:')) {
            roomIdMatch = message.text.split('Room ID:')[1].trim();
          } else if (message.text.includes('team-meeting/')) {
            roomIdMatch = message.text.split('team-meeting/')[1].trim().split(' ')[0];
          }

          const senderName = typeof message.sender === 'object' ? message.sender.name : 'A teammate';

          if (audioRef.current) {
            audioRef.current.play().catch(() => {});
          }

          toast.custom(
            (t) => (
              <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-lg flex items-center gap-4 min-w-[320px]">
                <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-lg flex items-center justify-center border border-indigo-100 shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="font-bold text-slate-900 text-sm">Meeting Invite</p>
                  <p className="text-xs text-slate-500 mt-0.5">{senderName} is inviting you.</p>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <button
                    onClick={() => {
                      toast.dismiss(t.id);
                      window.location.href = `/team-meeting/${roomIdMatch}`;
                    }}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                  >
                    Join
                  </button>
                  <button
                    onClick={() => toast.dismiss(t.id)}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ),
            { duration: 30000, id: `meeting-${roomIdMatch}` }
          );
        } else {
          // Normal Team Chat message: increment DM or group badge immediately
          if (message.groupId) {
            if (!window.location.pathname.includes('/chat')) {
              setUnreadGroupChats((prev) => prev + 1);
            }
          } else {
            setDbUnreadChats((prev) => prev + 1);
          }

          if (!window.location.pathname.includes('/chat')) {
            if (audioRef.current) {
              audioRef.current.play().catch(() => {});
            }
            const senderName =
              typeof message.sender === 'object' ? message.sender?.name : 'Teammate';
            toast(`New message from ${senderName}`, {
              icon: '💬',
              style: {
                background: '#ffffff',
                color: '#0f172a',
                border: '1px solid #fecdd3',
                fontSize: '13px',
                fontWeight: 600,
              },
            });
          }
        }
      });

      setSocket(newSocket);

      return () => {
        newSocket.disconnect();
      };
    } else {
      setDbUnreadChats(0);
      setUnreadGroupChats(0);
      setMeetingInvitesCount(0);
      setModuleBadges({});
    }
  }, [user, refreshUnreadChats, refreshModuleBadges]);

  const newTasksCount = moduleBadges.tasks || 0;

  return (
    <SocketContext.Provider
      value={{
        socket,
        unreadChatsCount,
        newTasksCount,
        meetingInvitesCount,
        moduleBadges,
        getBadgeForPath,
        clearModuleForPath,
        refreshUnreadChats,
        refreshModuleBadges,
        clearUnreadChats,
        clearNewTasks,
        clearMeetingInvites,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};
