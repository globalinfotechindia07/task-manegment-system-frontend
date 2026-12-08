import { useState, useEffect, useRef, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
} from '@tanstack/react-query';
import {
  HiOutlineChatBubbleLeftRight,
  HiOutlineUserGroup,
  HiOutlineMagnifyingGlass,
  HiOutlinePencilSquare,
  HiOutlinePencil,
  HiOutlineCheck,
  HiOutlinePaperClip,
  HiOutlineMicrophone,
  HiOutlinePaperAirplane,
  HiOutlineXMark,
  HiOutlineCamera,
  HiOutlineDocumentText,
  HiOutlineArrowLeft,
  HiOutlineArrowUpTray,
} from 'react-icons/hi2';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../../config';

/* ============================================================
   TOKENS (same as other pages)
   ============================================================ */
const tokens = {
  btnPrimary:
    'inline-flex items-center justify-center gap-1.5 font-semibold rounded-lg bg-indigo-600 text-white shadow-sm ' +
    'hover:bg-indigo-700 active:bg-indigo-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ' +
    'transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
  btnSecondary:
    'inline-flex items-center justify-center gap-1.5 font-semibold rounded-lg bg-white text-slate-700 border border-slate-300 shadow-sm ' +
    'hover:bg-slate-50 active:bg-slate-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
  input:
    'w-full bg-white border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-900 ' +
    'placeholder:text-slate-400 transition-colors ' +
    'focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20',
  label:
    'block text-[11px] font-semibold uppercase tracking-wider text-slate-600 mb-1.5',
  card: 'bg-white border border-slate-200 rounded-xl shadow-sm',
};

/* ============================================================
   HELPERS
   ============================================================ */
const renderTextWithLinks = (text) => {
  if (!text) return null;
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, i) => {
    if (part.match(urlRegex)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-400 hover:text-indigo-300 underline break-all"
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    return <span key={i}>{part}</span>;
  });
};

const formatTime = (date) =>
  new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const Avatar = ({ name, src, isGroup, size = 'md' }) => {
  const sizeMap = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-11 h-11 text-base',
  };
  const cls = sizeMap[size] || sizeMap.md;
  return (
    <div
      className={`${cls} rounded-full flex items-center justify-center font-bold flex-shrink-0 overflow-hidden border ${isGroup
        ? 'bg-indigo-100 border-indigo-200 text-indigo-700'
        : 'bg-slate-200 border-slate-200 text-slate-700'
        }`}
    >
      {src ? (
        <img src={`${API_BASE_URL}${src}`} alt={name || 'avatar'} className="w-full h-full object-cover" />
      ) : isGroup ? (
        <HiOutlineUserGroup className="w-5 h-5" />
      ) : (
        (name || '?').charAt(0).toUpperCase()
      )}
    </div>
  );
};

/* ============================================================
   MAIN COMPONENT
   ============================================================ */
const Chat = () => {
  const { user } = useAuth();
  const { socket, refreshUnreadChats } = useSocket();
  const outlet = useOutletContext();
  const queryClient = useQueryClient();
  const [selectedChat, setSelectedChat] = useState(null);
  const [messageText, setMessageText] = useState('');
  const [editingMessage, setEditingMessage] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const messagesEndRef = useRef(null);
  const messageInputRef = useRef(null);

  // Sync active conversation with layout to hide outer header on mobile
  useEffect(() => {
    if (outlet?.setHideHeaderOnMobile) {
      outlet.setHideHeaderOnMobile(!!selectedChat);
    }
    return () => {
      outlet?.setHideHeaderOnMobile?.(false);
    };
  }, [selectedChat, outlet]);

  // Media
  const [selectedFile, setSelectedFile] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const fileInputRef = useRef(null);
  const recordingTimerRef = useRef(null);

  // Group modal
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [isEditingGroup, setIsEditingGroup] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [groupName, setGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [groupIcon, setGroupIcon] = useState(null);
  const [groupIconPreview, setGroupIconPreview] = useState(null);
  const groupIconInputRef = useRef(null);

  /* ---------------- Queries (UNCHANGED) ---------------- */
  const { data: users } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const { data } = await api.get('/users');
      return data.filter((u) => u._id !== user._id);
    },
  });

  const { data: conversations, isLoading: conversationsLoading } = useQuery({
    queryKey: ['chatConversations'],
    queryFn: async () => {
      const { data } = await api.get('/chat/conversations');
      return data;
    },
  });

  const {
    data: messagesData,
    isLoading: messagesLoading,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ['chatMessages', selectedChat?._id],
    queryFn: async ({ pageParam = 0 }) => {
      if (!selectedChat) return [];
      const endpoint = selectedChat.isGroup
        ? `/chat/group/${selectedChat._id}`
        : `/chat/${selectedChat._id}`;
      const { data } = await api.get(`${endpoint}?limit=50&skip=${pageParam}`);
      return data;
    },
    getNextPageParam: (lastPage, allPages) => {
      return lastPage.length === 50 ? allPages.length * 50 : undefined;
    },
    enabled: !!selectedChat,
  });

  const messages = messagesData?.pages ? [...messagesData.pages].reverse().flat() : [];

  /* ---------------- Mutations (UNCHANGED) ---------------- */
  const sendMessageMutation = useMutation({
    mutationFn: async ({ text, file, audio }) => {
      if (file || audio) {
        const formData = new FormData();
        if (selectedChat.isGroup) formData.append('groupId', selectedChat._id);
        else formData.append('receiverId', selectedChat._id);

        if (text) formData.append('text', text);

        if (audio) {
          formData.append('media', audio, `audio-${Date.now()}.webm`);
          formData.append('mediaType', 'audio');
        } else if (file) {
          formData.append('media', file);
          const type = file.type.split('/')[0];
          formData.append(
            'mediaType',
            ['image', 'video', 'audio'].includes(type) ? type : 'document'
          );
        }

        const { data } = await api.post('/chat/send-media', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        return data;
      } else {
        const payload = selectedChat.isGroup
          ? { groupId: selectedChat._id, text }
          : { receiverId: selectedChat._id, text };
        const { data } = await api.post('/chat/send', payload);
        return data;
      }
    },
    onSuccess: (newMessage, variables) => {
      queryClient.setQueryData(['chatMessages', selectedChat?._id], (old) => {
        if (!old || !old.pages) return old;
        const exists = old.pages.some((page) => page.some((m) => m._id === newMessage._id));
        if (exists) return old;
        const newPages = [...old.pages];
        newPages[0] = [...newPages[0], newMessage];
        return { ...old, pages: newPages };
      });

      if (selectedChat?._id) {
        updateConversationSidebar(selectedChat._id, newMessage);
      }
      if (variables?.file || variables?.audio) {
        setSelectedFile(null);
        setAudioBlob(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
      requestAnimationFrame(() => {
        messageInputRef.current?.focus({ preventScroll: true });
      });
    },
    onError: (error, variables) => {
      if (variables?.text && !variables?.file && !variables?.audio) {
        setMessageText((curr) => (curr ? curr : variables.text));
      }
      toast.error(error.response?.data?.message || 'Failed to send message');
    },
  });

  const applyUpdatedMessageToCache = useCallback(
    (updatedMessage) => {
      if (!updatedMessage?._id) return;
      const myUserId = user?._id || user?.id;
      const isGroupMessage = Boolean(updatedMessage.groupId);
      const senderId =
        updatedMessage.sender && typeof updatedMessage.sender === 'object'
          ? updatedMessage.sender._id || updatedMessage.sender.id
          : updatedMessage.sender;
      const receiverId =
        updatedMessage.receiver && typeof updatedMessage.receiver === 'object'
          ? updatedMessage.receiver._id || updatedMessage.receiver.id
          : updatedMessage.receiver;
      const isFromMe = Boolean(
        myUserId && senderId && String(senderId) === String(myUserId)
      );

      const conversationId = isGroupMessage
        ? updatedMessage.groupId
        : isFromMe
          ? receiverId
          : senderId;

      if (conversationId) {
        queryClient.setQueryData(['chatMessages', conversationId], (old) => {
          if (!old || !old.pages) return old;
          return {
            ...old,
            pages: old.pages.map((page) =>
              page.map((m) =>
                String(m._id) === String(updatedMessage._id)
                  ? { ...m, ...updatedMessage }
                  : m
              )
            ),
          };
        });

        queryClient.setQueryData(['chatConversations'], (oldConvos) => {
          if (!oldConvos) return oldConvos;
          return oldConvos.map((c) => {
            if (String(c._id) !== String(conversationId)) return c;
            const latest = c.latestMessage;
            const sameMessageId =
              latest?._id && String(latest._id) === String(updatedMessage._id);
            const sameTimestamp =
              latest?.createdAt &&
              updatedMessage.createdAt &&
              new Date(latest.createdAt).getTime() ===
                new Date(updatedMessage.createdAt).getTime();
            if (!sameMessageId && !sameTimestamp) return c;
            return {
              ...c,
              latestMessage: {
                ...latest,
                _id: updatedMessage._id,
                text: updatedMessage.text,
                isEdited: Boolean(updatedMessage.isEdited),
                editedAt: updatedMessage.editedAt || null,
              },
            };
          });
        });
      }
    },
    [queryClient, user?._id, user?.id]
  );

  const editMessageMutation = useMutation({
    mutationFn: async ({ messageId, text }) => {
      const { data } = await api.put(`/chat/message/${messageId}`, { text });
      return data;
    },
    onSuccess: (updatedMessage) => {
      applyUpdatedMessageToCache(updatedMessage);
      setEditingMessage(null);
      setMessageText('');
      requestAnimationFrame(() => {
        messageInputRef.current?.focus({ preventScroll: true });
      });
      toast.success('Message edited');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update message');
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (userId) => {
      await api.put(`/chat/read/${userId}`);
    },
    onSuccess: (_, userId) => {
      queryClient.setQueryData(['chatConversations'], (oldConvos) => {
        if (!oldConvos) return oldConvos;
        return oldConvos.map((c) =>
          c._id === userId ? { ...c, unreadCount: 0 } : c
        );
      });
      queryClient.setQueryData(['chatMessages', userId], (oldData) => {
        if (!oldData || !oldData.pages) return oldData;
        return {
          ...oldData,
          pages: oldData.pages.map((page) =>
            page.map((m) =>
              !m.read && m.receiver === user._id ? { ...m, read: true } : m
            )
          ),
        };
      });
      if (refreshUnreadChats) refreshUnreadChats();
    },
  });

  useEffect(() => {
    if (selectedChat && !selectedChat.isGroup) {
      const convo = conversations?.find((c) => c._id === selectedChat._id);
      if (convo && convo.unreadCount > 0) {
        markAsReadMutation.mutate(selectedChat._id);
      }
    }
  }, [selectedChat, conversations]);

  useEffect(() => {
    if (refreshUnreadChats) refreshUnreadChats();
  }, [refreshUnreadChats]);

  const updateConversationSidebar = (chatId, newMessage, incrementUnread = false) => {
    queryClient.setQueryData(['chatConversations'], (oldConvos) => {
      if (!oldConvos) return oldConvos;
      const updated = oldConvos.map((c) => {
        if (c._id === chatId) {
          return {
            ...c,
            unreadCount: incrementUnread ? (c.unreadCount || 0) + 1 : c.unreadCount,
            latestMessage: {
              _id: newMessage._id,
              text: newMessage.text,
              mediaType: newMessage.mediaType,
              createdAt: newMessage.createdAt,
              sender: newMessage.sender,
              isEdited: Boolean(newMessage.isEdited),
              editedAt: newMessage.editedAt || null,
            },
            updatedAt: newMessage.createdAt,
          };
        }
        return c;
      });
      return updated.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    });
  };

  const createGroupMutation = useMutation({
    mutationFn: async (formData) => {
      const { data } = await api.post('/chat/groups', formData);
      return data;
    },
    onSuccess: () => {
      toast.success('Group created successfully!');
      queryClient.invalidateQueries(['chatConversations']);
      setShowGroupModal(false);
      setGroupName('');
      setSelectedMembers([]);
      setIsEditingGroup(false);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to create group');
    },
  });

  const updateGroupMutation = useMutation({
    mutationFn: async ({ groupId, formData }) => {
      const { data } = await api.put(`/chat/groups/${groupId}`, formData);
      return data;
    },
    onSuccess: (updatedGroup) => {
      toast.success('Group updated successfully!');
      queryClient.invalidateQueries(['chatConversations']);
      setShowGroupModal(false);
      setGroupName('');
      setSelectedMembers([]);
      setIsEditingGroup(false);
      setEditingGroupId(null);
      setGroupIcon(null);
      setGroupIconPreview(null);
      if (selectedChat && selectedChat._id === updatedGroup._id) {
        setSelectedChat((prev) => ({
          ...prev,
          name: updatedGroup.name,
          members: updatedGroup.members,
          profilePicture: updatedGroup.groupIcon,
        }));
      }
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update group');
    },
  });

  /* ---------------- Notifications permission ---------------- */
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  /* ---------------- Socket (UNCHANGED) ---------------- */
  useEffect(() => {
    if (!socket) return;

    const handleReceiveMessage = (message) => {
      const myUserId = user?._id || user?.id;
      const isGroupMessage = !!message.groupId;
      const senderId =
        message.sender && typeof message.sender === 'object'
          ? (message.sender._id || message.sender.id)
          : message.sender;
      const receiverId =
        message.receiver && typeof message.receiver === 'object'
          ? (message.receiver._id || message.receiver.id)
          : message.receiver;
      const isFromMe = Boolean(
        myUserId && senderId && String(senderId) === String(myUserId)
      );

      const conversationId = isGroupMessage
        ? message.groupId
        : isFromMe
          ? receiverId
          : senderId;

      let isViewingThisChat = false;
      if (selectedChat) {
        if (selectedChat.isGroup && isGroupMessage && String(selectedChat._id) === String(message.groupId)) {
          isViewingThisChat = true;
        } else if (
          !selectedChat.isGroup &&
          !isGroupMessage &&
          String(selectedChat._id) === String(conversationId)
        ) {
          isViewingThisChat = true;
        }
      }

      if (isViewingThisChat) {
        queryClient.setQueryData(['chatMessages', selectedChat._id], (old) => {
          if (!old || !old.pages) return { pages: [[message]], pageParams: [0] };
          const exists = old.pages.some((page) => page.some((m) => m._id === message._id));
          if (exists) return old;
          const newPages = [...old.pages];
          newPages[0] = [...newPages[0], message];
          return { ...old, pages: newPages };
        });
        if (!isGroupMessage && !isFromMe) {
          api
            .put(`/chat/read/${conversationId}`)
            .then(() => refreshUnreadChats?.())
            .catch(console.error);
        }
      } else {
        if (!message.text || !message.text.includes('Room ID:')) {
          let title = 'New Message';
          if (isGroupMessage) {
            if (!isFromMe) {
              title = `New group message`;
              toast.success(title);
            }
          } else if (!isFromMe) {
            title = `New message from ${message.sender?.name || 'someone'}`;
            toast.success(title);
          }

          if (
            'Notification' in window &&
            Notification.permission === 'granted' &&
            !isFromMe
          ) {
            new Notification(title, {
              body:
                message.text ||
                (message.mediaType ? `Sent a ${message.mediaType}` : 'New message'),
            });
          }
        }
      }

      updateConversationSidebar(conversationId, message, !isViewingThisChat);
    };

    const handleMessagesRead = ({ readerId }) => {
      if (selectedChat && !selectedChat.isGroup && selectedChat._id === readerId) {
        queryClient.setQueryData(['chatMessages', selectedChat._id], (oldData) => {
          if (!oldData || !oldData.pages) return oldData;
          return {
            ...oldData,
            pages: oldData.pages.map((page) =>
              page.map((m) =>
                !m.read && m.sender === user._id ? { ...m, read: true } : m
              )
            ),
          };
        });
      }
    };

    socket.on('receive_message', handleReceiveMessage);
    socket.on('messages_read', handleMessagesRead);
    socket.on('message_updated', applyUpdatedMessageToCache);

    return () => {
      socket.off('receive_message', handleReceiveMessage);
      socket.off('messages_read', handleMessagesRead);
      socket.off('message_updated', applyUpdatedMessageToCache);
    };
  }, [socket, selectedChat, queryClient, user._id, applyUpdatedMessageToCache]);

  /* ---------------- Scroll handling (UNCHANGED) ---------------- */
  const chatContainerRef = useRef(null);
  const [prevScrollHeight, setPrevScrollHeight] = useState(0);

  useEffect(() => {
    if (chatContainerRef.current) {
      if (prevScrollHeight > 0) {
        const diff = chatContainerRef.current.scrollHeight - prevScrollHeight;
        chatContainerRef.current.scrollTop = diff;
        setPrevScrollHeight(0);
      } else if (!isFetchingNextPage) {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [messages, isFetchingNextPage, prevScrollHeight]);

  // Mobile keyboard & visual viewport handler to keep messages in view
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const scrollToLatest = (behavior = 'smooth') => {
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({ behavior, block: 'end' });
      }
    };

    if (window.visualViewport) {
      const handleResize = () => {
        // When keyboard opens or window resizes, keep chat scrolled to latest message
        scrollToLatest('smooth');
      };
      window.visualViewport.addEventListener('resize', handleResize);
      window.visualViewport.addEventListener('scroll', handleResize);
      return () => {
        window.visualViewport.removeEventListener('resize', handleResize);
        window.visualViewport.removeEventListener('scroll', handleResize);
      };
    }
  }, [selectedChat]);

  const handleInputFocus = () => {
    // Scroll smoothly and prevent any window scrolling on mobile WebView
    if (typeof window !== 'undefined' && window.scrollY !== 0) {
      window.scrollTo(0, 0);
    }
    setTimeout(() => {
      if (typeof window !== 'undefined' && window.scrollY !== 0) window.scrollTo(0, 0);
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 150);
    setTimeout(() => {
      if (typeof window !== 'undefined' && window.scrollY !== 0) window.scrollTo(0, 0);
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    }, 350);
  };

  const handleScroll = useCallback(
    (e) => {
      if (e.target.scrollTop === 0 && hasNextPage && !isFetchingNextPage) {
        setPrevScrollHeight(e.target.scrollHeight);
        fetchNextPage();
      }
    },
    [hasNextPage, isFetchingNextPage, fetchNextPage]
  );

  /* ---------------- Handlers (UNCHANGED) ---------------- */
  const handleSend = (e) => {
    e.preventDefault();
    if (!selectedChat) return;

    // Keep mobile virtual keyboard open across send/edit actions
    messageInputRef.current?.focus({ preventScroll: true });

    if (editingMessage) {
      const trimmed = messageText.trim();
      if (!trimmed || editMessageMutation.isPending) return;
      if (trimmed === (editingMessage.text || '').trim()) {
        setEditingMessage(null);
        setMessageText('');
        return;
      }
      editMessageMutation.mutate({
        messageId: editingMessage._id,
        text: trimmed,
      });
      requestAnimationFrame(() => {
        messageInputRef.current?.focus({ preventScroll: true });
      });
      return;
    }

    if ((!messageText.trim() && !selectedFile && !audioBlob) || sendMessageMutation.isPending) {
      return;
    }

    const payload = {
      text: messageText,
      file: selectedFile,
      audio: audioBlob,
    };

    // Clear text synchronously on user gesture so mobile keyboard & IME stay active cleanly
    if (!selectedFile && !audioBlob) {
      setMessageText('');
    }
    sendMessageMutation.mutate(payload);
    requestAnimationFrame(() => {
      messageInputRef.current?.focus({ preventScroll: true });
    });
  };

  const handleStartEditMessage = (msg) => {
    if (!msg?._id) return;
    setEditingMessage(msg);
    setMessageText(msg.text || '');
    clearMedia();
    requestAnimationFrame(() => {
      messageInputRef.current?.focus({ preventScroll: true });
    });
  };

  const handleCancelEdit = () => {
    setEditingMessage(null);
    setMessageText('');
    requestAnimationFrame(() => {
      messageInputRef.current?.focus({ preventScroll: true });
    });
  };

  const handleEditGroup = (e) => {
    e.stopPropagation();
    openEditGroupModal(selectedChat);
  };

  const handleGroupIconChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast.error('Image size should be less than 2MB');
        return;
      }
      setGroupIcon(file);
      setGroupIconPreview(URL.createObjectURL(file));
    }
  };

  const handleCreateGroup = (e) => {
    e.preventDefault();
    if (!groupName.trim() || selectedMembers.length === 0) {
      toast.error('Please enter a group name and select at least one member');
      return;
    }

    const formData = new FormData();
    formData.append('name', groupName);
    formData.append('members', JSON.stringify(selectedMembers));
    if (groupIcon) formData.append('groupIcon', groupIcon);

    if (isEditingGroup) {
      updateGroupMutation.mutate({ groupId: editingGroupId, formData });
    } else {
      createGroupMutation.mutate(formData);
    }
  };

  const openCreateGroupModal = () => {
    setIsEditingGroup(false);
    setEditingGroupId(null);
    setGroupName('');
    setSelectedMembers([]);
    setGroupIcon(null);
    setGroupIconPreview(null);
    setShowGroupModal(true);
  };

  const openEditGroupModal = (group) => {
    setIsEditingGroup(true);
    setEditingGroupId(group._id);
    setGroupName(group.name);
    const memberIds = group.members
      .map((m) => (typeof m === 'object' ? m._id : m))
      .filter((id) => id !== user._id);
    setSelectedMembers(memberIds);
    setGroupIcon(null);
    setGroupIconPreview(
      group.profilePicture ? `${API_BASE_URL}${group.profilePicture}` : null
    );
    setShowGroupModal(true);
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      toast.error('Microphone access denied or unavailable');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
    }
  };

  const clearMedia = () => {
    setSelectedFile(null);
    setAudioBlob(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const filteredConversations = conversations?.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.designation && c.designation.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const fmtDuration = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  /* ============================================================
     RENDER
     ============================================================ */
  return (
    <div className="w-full h-full flex-1 flex flex-col min-h-0 overflow-hidden bg-slate-50">
      <div className="flex-1 flex flex-col w-full h-full p-0 sm:p-2 md:p-3 overflow-hidden min-h-0">
        <div className="flex-1 overflow-hidden sm:border border-slate-200 sm:shadow-sm sm:rounded-xl flex flex-col bg-white min-h-0">
          {/* ===================== HEADER ===================== */}
          <div
            className={`px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-200 ${
              selectedChat ? 'hidden md:flex' : 'flex'
            } flex-wrap items-center justify-between gap-2 bg-white shrink-0`}
          >
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                <HiOutlineChatBubbleLeftRight className="w-5 h-5 sm:w-6 sm:h-6 text-indigo-600" />
                Messages
              </h1>
              {socket ? (
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Connected
                </span>
              ) : (
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 bg-rose-50 text-rose-700 rounded-full border border-rose-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  Disconnected
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={openCreateGroupModal}
              className={`${tokens.btnPrimary} px-3 py-2 text-xs`}
            >
              <HiOutlineUserGroup className="w-4 h-4" />
              <span>New Group</span>
            </button>
          </div>

          {/* ===================== BODY ===================== */}
          <div className="flex flex-1 overflow-hidden min-h-0">
            {/* ---------- SIDEBAR ---------- */}
            <div
              className={`${
                selectedChat ? 'hidden md:flex' : 'flex'
              } w-full md:w-80 lg:w-96 border-r-0 md:border-r border-slate-200 flex-col bg-slate-50 min-h-0`}
            >
              <div className="p-2.5 sm:p-3 border-b border-slate-200 bg-white shrink-0">
                <div className="relative">
                  <HiOutlineMagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search chats…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`${tokens.input} pl-9 text-xs`}
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1 min-h-0 overscroll-contain touch-pan-y scrollbar-thin scrollbar-thumb-slate-300">
                {conversationsLoading ? (
                  <div className="flex flex-col items-center justify-center py-10 opacity-60">
                    <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mb-3" />
                    <p className="text-slate-500 text-xs">Loading chats…</p>
                  </div>
                ) : filteredConversations?.length === 0 ? (
                  <p className="text-slate-400 text-center py-10 text-xs">
                    No conversations found.
                  </p>
                ) : (
                  filteredConversations?.map((chat) => (
                    <button
                      key={chat._id}
                      type="button"
                      onClick={() => {
                        setSelectedChat(chat);
                        setEditingMessage(null);
                        setMessageText('');
                        if (chat.unreadCount > 0) {
                          queryClient.setQueryData(['chatConversations'], (old) => {
                            return old?.map((c) =>
                              c._id === chat._id ? { ...c, unreadCount: 0 } : c
                            );
                          });
                        }
                      }}
                      className={`w-full flex items-start gap-3 p-3 rounded-xl transition-all text-left ${selectedChat?._id === chat._id
                        ? 'bg-indigo-50 border border-indigo-200'
                        : 'hover:bg-slate-100 border border-transparent'
                        }`}
                    >
                      <Avatar
                        name={chat.name}
                        src={chat.profilePicture}
                        isGroup={chat.isGroup}
                        size="lg"
                      />
                      <div className="overflow-hidden flex-1 mt-0.5">
                        <div className="flex justify-between items-baseline mb-0.5 gap-2">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {chat.name}
                          </p>
                          {chat.latestMessage && (
                            <span className="text-[10px] text-slate-400 flex-shrink-0">
                              {formatTime(chat.latestMessage.createdAt)}
                            </span>
                          )}
                        </div>
                        {chat.latestMessage ? (
                          <p
                            className={`text-xs truncate ${chat.unreadCount > 0
                              ? 'text-slate-900 font-semibold'
                              : 'text-slate-500'
                              }`}
                          >
                            {chat.isGroup &&
                              typeof chat.latestMessage.sender === 'object' &&
                              chat.latestMessage.sender._id === user._id
                              ? 'You: '
                              : ''}
                            {chat.isGroup &&
                              typeof chat.latestMessage.sender === 'object' &&
                              chat.latestMessage.sender._id !== user._id
                              ? `${chat.latestMessage.sender.name}: `
                              : ''}
                            {chat.latestMessage.mediaType
                              ? `Sent a ${chat.latestMessage.mediaType}`
                              : chat.latestMessage.text}
                            {chat.latestMessage.isEdited && (
                              <span className="ml-1 text-[10px] italic text-amber-600 font-semibold">
                                (edited)
                              </span>
                            )}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400 italic">
                            Tap to start chatting
                          </p>
                        )}
                      </div>
                      {chat.unreadCount > 0 && (
                        <div className="flex-shrink-0 flex items-center justify-center min-w-[18px] h-[18px] bg-indigo-600 rounded-full px-1.5 mt-5">
                          <span className="text-[10px] font-bold text-white">
                            {chat.unreadCount}
                          </span>
                        </div>
                      )}
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* ---------- CHAT AREA ---------- */}
            <div
              className={`${
                selectedChat ? 'flex' : 'hidden md:flex'
              } flex-1 flex-col bg-white relative min-w-0 min-h-0 overflow-hidden`}
            >
              {selectedChat ? (
                <>
                  {/* Chat header */}
                  <div className="px-3 py-2.5 sm:py-3 pt-[max(0.6rem,env(safe-area-inset-top,0px))] sm:pt-2.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-white shrink-0 z-10 shadow-2xs">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {/* Mobile back */}
                      <button
                        type="button"
                        onClick={() => setSelectedChat(null)}
                        className="md:hidden p-1.5 -ml-1 rounded-lg hover:bg-slate-100 text-slate-600 active:bg-slate-200 shrink-0 cursor-pointer"
                        aria-label="Back to chats"
                      >
                        <HiOutlineArrowLeft className="w-5 h-5" />
                      </button>
                      <Avatar
                        name={selectedChat.name}
                        src={selectedChat.profilePicture}
                        isGroup={selectedChat.isGroup}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {selectedChat.name}
                        </h2>
                        <p className="text-[10px] sm:text-[11px] text-slate-500 truncate flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block shrink-0" />
                          {selectedChat.isGroup
                            ? `${selectedChat.members?.length || 0} members`
                            : selectedChat.role || 'Member'}
                        </p>
                      </div>
                    </div>
                    {selectedChat.isGroup && selectedChat.admin === user._id && (
                      <button
                        type="button"
                        onClick={() => openEditGroupModal(selectedChat)}
                        className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-indigo-600 transition-colors shrink-0 cursor-pointer"
                        title="Edit Group"
                      >
                        <HiOutlinePencilSquare className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Messages */}
                  <div
                    ref={chatContainerRef}
                    onScroll={handleScroll}
                    className="flex-1 overflow-y-auto px-2.5 sm:px-4 py-3 space-y-2.5 bg-slate-50/70 min-h-0 overscroll-contain touch-pan-y scrollbar-thin scrollbar-thumb-slate-300"
                  >
                    {isFetchingNextPage && (
                      <div className="flex justify-center py-2">
                        <div className="animate-spin rounded-full h-5 w-5 border-2 border-indigo-600 border-t-transparent" />
                      </div>
                    )}
                    {messagesLoading ? (
                      <div className="flex justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-[3px] border-indigo-600 border-t-transparent" />
                      </div>
                    ) : messages?.length === 0 ? (
                      <div className="h-full flex items-center justify-center">
                        <div className="bg-white px-4 py-2 rounded-full text-slate-500 text-xs shadow-sm border border-slate-200">
                          No messages yet. Send a message to start!
                        </div>
                      </div>
                    ) : (
                      messages?.map((msg, index) => {
                        const myUserId = user?._id || user?.id;
                        const msgSenderId =
                          msg.sender && typeof msg.sender === 'object'
                            ? (msg.sender._id || msg.sender.id)
                            : msg.sender;
                        const isMine = Boolean(
                          myUserId && msgSenderId && String(msgSenderId) === String(myUserId)
                        );
                        const senderObj =
                          msg.sender && typeof msg.sender === 'object' ? msg.sender : null;
                        const senderName = isMine
                          ? 'You'
                          : senderObj?.name || 'Unknown';

                        return (
                          <div
                            key={msg._id || index}
                            className={`group/msg w-full flex items-end gap-1.5 ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex-shrink-0 bg-slate-200 border border-slate-200 flex items-center justify-center overflow-hidden mt-auto ${isMine ? 'order-2' : 'order-1'}`}
                            >
                              {isMine ? (
                                user?.profilePicture ? (
                                  <img
                                    src={`${API_BASE_URL}${user.profilePicture}`}
                                    alt=""
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <span className="text-[11px] font-bold text-indigo-700">
                                    {user?.name?.charAt(0)?.toUpperCase()}
                                  </span>
                                )
                              ) : senderObj?.profilePicture ? (
                                <img
                                  src={`${API_BASE_URL}${senderObj.profilePicture}`}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-[11px] font-bold text-slate-600">
                                  {senderName.charAt(0)?.toUpperCase()}
                                </span>
                              )}
                            </div>

                            <div
                              className={`max-w-[85%] sm:max-w-[75%] flex flex-col gap-0.5 ${isMine ? 'items-end order-1' : 'items-start order-2'}`}
                            >
                              {selectedChat.isGroup && !isMine && (
                                <span className="text-[11px] font-medium text-slate-500 ml-2">
                                  {senderName}
                                </span>
                              )}
                              <div className={`flex items-center gap-1.5 ${isMine ? 'flex-row' : 'flex-row-reverse'}`}>
                                {isMine && msg.text && !msg.text.includes('Room ID:') && (
                                  <button
                                    type="button"
                                    onPointerDown={(e) => e.preventDefault()}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => handleStartEditMessage(msg)}
                                    title="Edit message"
                                    aria-label="Edit message"
                                    className={`p-1.5 rounded-full transition-opacity shrink-0 cursor-pointer ${
                                      editingMessage?._id === msg._id
                                        ? 'opacity-100 bg-amber-100 text-amber-700'
                                        : 'opacity-70 sm:opacity-0 sm:group-hover/msg:opacity-100 text-slate-400 hover:text-indigo-600 hover:bg-white shadow-2xs'
                                    }`}
                                  >
                                    <HiOutlinePencil className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <div
                                  className={`rounded-2xl px-3 py-2 shadow-sm relative text-xs leading-relaxed ${
                                    isMine
                                      ? 'bg-indigo-600 text-white rounded-br-md'
                                      : 'bg-white text-slate-800 rounded-bl-md border border-slate-200'
                                  } ${editingMessage?._id === msg._id ? 'ring-2 ring-amber-400 ring-offset-1' : ''}`}
                                >
                                {msg.mediaUrl && (
                                  <div className="mb-1 rounded-xl overflow-hidden max-w-[200px] sm:max-w-xs">
                                    {msg.mediaType === 'image' && (
                                      <img
                                        src={`${API_BASE_URL}${msg.mediaUrl}`}
                                        alt="Attachment"
                                        className="w-full h-auto object-cover max-h-60"
                                      />
                                    )}
                                    {msg.mediaType === 'video' && (
                                      <video
                                        src={`${API_BASE_URL}${msg.mediaUrl}`}
                                        controls
                                        className="w-full h-auto max-h-60"
                                      />
                                    )}
                                    {msg.mediaType === 'audio' && (
                                      <audio
                                        src={`${API_BASE_URL}${msg.mediaUrl}`}
                                        controls
                                        className="w-full max-w-[180px] h-8 mt-1"
                                      />
                                    )}
                                    {msg.mediaType === 'document' && (
                                      <a
                                        href={`${API_BASE_URL}${msg.mediaUrl}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex items-center gap-1.5 p-2 bg-slate-50 border border-slate-200 rounded-lg text-xs hover:underline text-indigo-700"
                                      >
                                        <HiOutlineDocumentText className="w-4 h-4" />
                                        Document
                                      </a>
                                    )}
                                  </div>
                                )}
                                {msg.text && (
                                  <div className="text-xs whitespace-pre-wrap break-words leading-relaxed">
                                    {msg.text.includes('Room ID:') ? (
                                      <>
                                        {msg.text.split('Room ID:')[0]}
                                        <br />
                                        <span className="font-semibold">Room ID: </span>
                                        <a
                                          href={`/team-meeting/${msg.text
                                            .split('Room ID:')[1]
                                            .trim()}`}
                                          className={`underline font-mono select-all ${isMine
                                            ? 'text-indigo-100 hover:text-white'
                                            : 'text-indigo-600 hover:text-indigo-800'
                                            }`}
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          {msg.text.split('Room ID:')[1].trim()}
                                        </a>
                                      </>
                                    ) : (
                                      renderTextWithLinks(msg.text)
                                    )}
                                  </div>
                                )}
                                <div
                                  className={`text-[10px] pt-1 flex items-center justify-end gap-1.5 ${isMine ? 'text-indigo-200' : 'text-slate-400'
                                    }`}
                                >
                                  {msg.isEdited && (
                                    <span
                                      title={msg.editedAt ? `Edited at ${formatTime(msg.editedAt)}` : 'Edited'}
                                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-semibold leading-none ${
                                        isMine
                                          ? 'bg-white/15 text-indigo-50 border border-white/20'
                                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                                      }`}
                                    >
                                      <HiOutlinePencil className="w-2.5 h-2.5" />
                                      <span>Edited</span>
                                    </span>
                                  )}
                                  <span>{formatTime(msg.createdAt)}</span>
                                </div>
                              </div>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* ---------- INPUT AREA ---------- */}
                  <div className="px-2.5 py-2 sm:px-3 sm:py-2.5 bg-white border-t border-slate-200 flex flex-col gap-1.5 shrink-0 z-10 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]">
                    {/* Active Edit Message Banner */}
                    {editingMessage && (
                      <div className="flex items-center justify-between gap-2 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200">
                        <div className="flex items-center gap-2 min-w-0">
                          <HiOutlinePencil className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 block leading-none">
                              Editing Message
                            </span>
                            <p className="text-xs text-slate-700 truncate mt-0.5">
                              {editingMessage.text}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onPointerDown={(e) => e.preventDefault()}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={handleCancelEdit}
                          className="p-1 rounded-md text-amber-700 hover:bg-amber-100 shrink-0 cursor-pointer"
                          aria-label="Cancel edit"
                          title="Cancel edit (Esc)"
                        >
                          <HiOutlineXMark className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {/* Media preview chip */}
                    {(selectedFile || audioBlob) && (
                      <div className="flex items-center gap-2 bg-indigo-50/80 px-2.5 py-1.5 rounded-lg border border-indigo-100 w-fit max-w-full">
                        {selectedFile && (
                          <span className="text-xs text-indigo-700 truncate max-w-[180px] font-medium flex items-center gap-1.5">
                            <HiOutlinePaperClip className="w-3.5 h-3.5 shrink-0" />
                            {selectedFile.name}
                          </span>
                        )}
                        {audioBlob && (
                          <span className="text-xs text-indigo-700 font-medium flex items-center gap-1.5">
                            <HiOutlineMicrophone className="w-3.5 h-3.5 shrink-0" />
                            Voice Note ({Math.round(audioBlob.size / 1024)} KB)
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={clearMedia}
                          className="text-slate-400 hover:text-rose-600 shrink-0 cursor-pointer"
                          aria-label="Remove media"
                        >
                          <HiOutlineXMark className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {/* Recording indicator */}
                    {isRecording && (
                      <div className="flex items-center gap-2 bg-rose-50 px-2.5 py-1.5 rounded-lg border border-rose-200 w-fit">
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                        <span className="text-xs font-semibold text-rose-700">
                          Recording… {fmtDuration(recordingSeconds)}
                        </span>
                      </div>
                    )}

                    <form onSubmit={handleSend} className="flex gap-1.5 items-center w-full">
                      {!editingMessage && (
                        <label
                          onPointerDown={(e) => e.preventDefault()}
                          onMouseDown={(e) => e.preventDefault()}
                          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer transition-colors flex-shrink-0"
                        >
                          <input
                            type="file"
                            className="hidden"
                            ref={fileInputRef}
                            onChange={handleFileChange}
                          />
                          <HiOutlinePaperClip className="w-5 h-5" />
                        </label>
                      )}

                      <input
                        ref={messageInputRef}
                        type="text"
                        enterKeyHint={editingMessage ? 'done' : 'send'}
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape' && editingMessage) {
                            e.preventDefault();
                            handleCancelEdit();
                          }
                        }}
                        onFocus={handleInputFocus}
                        placeholder={
                          isRecording
                            ? 'Recording audio…'
                            : editingMessage
                              ? 'Edit your message…'
                              : 'Type a message…'
                        }
                        disabled={isRecording}
                        className="flex-1 bg-slate-100/80 border border-slate-200 rounded-full px-4 py-2 sm:py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none min-w-0 disabled:opacity-50 transition-colors"
                      />

                      {!editingMessage && !messageText.trim() && !selectedFile && !audioBlob && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.preventDefault()}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={isRecording ? stopRecording : startRecording}
                          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer ${
                            isRecording
                              ? 'bg-rose-50 text-rose-600'
                              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                          }`}
                          aria-label={isRecording ? 'Stop recording' : 'Record audio'}
                        >
                          <HiOutlineMicrophone className="w-5 h-5" />
                        </button>
                      )}

                      <button
                        type="submit"
                        onPointerDown={(e) => e.preventDefault()}
                        onMouseDown={(e) => e.preventDefault()}
                        aria-disabled={
                          editingMessage
                            ? !messageText.trim() || editMessageMutation.isPending
                            : (!messageText.trim() && !selectedFile && !audioBlob) ||
                              sendMessageMutation.isPending
                        }
                        className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white transition-all active:scale-95 flex-shrink-0 shadow-sm cursor-pointer ${
                          editingMessage
                            ? 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
                            : 'bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800'
                        } ${
                          (
                            editingMessage
                              ? !messageText.trim() || editMessageMutation.isPending
                              : (!messageText.trim() && !selectedFile && !audioBlob) ||
                                sendMessageMutation.isPending
                          )
                            ? 'opacity-40 active:scale-100'
                            : ''
                        }`}
                        aria-label={editingMessage ? 'Save edited message' : 'Send message'}
                      >
                        {editingMessage ? (
                          <HiOutlineCheck className="w-4 h-4" />
                        ) : (
                          <HiOutlinePaperAirplane className="w-4 h-4 ml-0.5" />
                        )}
                      </button>
                    </form>
                  </div>
                </>
              ) : (
                /* ---------- EMPTY CHAT STATE ---------- */
                <div className="h-full flex flex-col items-center justify-center text-slate-400 p-4">
                  <div className="w-16 h-16 mb-4 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center">
                    <HiOutlineChatBubbleLeftRight className="w-8 h-8 text-indigo-600" />
                  </div>
                  <p className="text-base font-bold text-slate-900">Your Messages</p>
                  <p className="text-xs mt-1 max-w-xs text-center text-slate-500 leading-relaxed">
                    Select a conversation from the sidebar or start a new group to begin messaging.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ===================== GROUP MODAL ===================== */}
      {showGroupModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="group-modal-title"
        >
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setShowGroupModal(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white rounded-t-2xl sm:rounded-2xl border-0 sm:border border-slate-200 shadow-2xl w-full sm:max-w-md max-h-[95dvh] sm:max-h-[90vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 shrink-0">
              <h2
                id="group-modal-title"
                className="text-base font-bold text-slate-900 truncate"
              >
                {isEditingGroup ? 'Edit Group' : 'Create New Group'}
              </h2>
              <button
                type="button"
                onClick={() => setShowGroupModal(false)}
                className="p-1.5 -mr-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors shrink-0"
                aria-label="Close"
              >
                <HiOutlineXMark className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateGroup}
              className="flex flex-col flex-1 overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Icon + name */}
                <div className="flex items-center gap-4">
                  <div className="relative shrink-0">
                    <div className="w-16 h-16 rounded-full bg-slate-100 border-2 border-slate-200 overflow-hidden flex items-center justify-center">
                      {groupIconPreview ? (
                        <img
                          src={groupIconPreview}
                          alt="Group Icon"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <HiOutlineUserGroup className="w-8 h-8 text-slate-400" />
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => groupIconInputRef.current?.click()}
                      className="absolute bottom-0 right-0 w-6 h-6 bg-indigo-600 rounded-full flex items-center justify-center text-white border-2 border-white hover:bg-indigo-700 transition-colors shadow-sm"
                      aria-label="Upload group icon"
                    >
                      <HiOutlineCamera className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="file"
                      ref={groupIconInputRef}
                      className="hidden"
                      accept="image/*"
                      onChange={handleGroupIconChange}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <label className={tokens.label}>Group Name *</label>
                    <input
                      type="text"
                      required
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      className={tokens.input}
                      placeholder="e.g. Engineering Team"
                    />
                  </div>
                </div>

                {/* Members */}
                <div>
                  <label className={tokens.label}>
                    Select Members ({selectedMembers.length})
                  </label>
                  <div className="max-h-[280px] overflow-y-auto bg-slate-50 border border-slate-200 rounded-xl p-1.5 space-y-0.5">
                    {users?.map((u) => (
                      <label
                        key={u._id}
                        className="flex items-center gap-3 p-2 hover:bg-white rounded-lg cursor-pointer transition-colors border border-transparent hover:border-slate-200"
                      >
                        <input
                          type="checkbox"
                          checked={selectedMembers.includes(u._id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedMembers([...selectedMembers, u._id]);
                            } else {
                              setSelectedMembers(
                                selectedMembers.filter((id) => id !== u._id)
                              );
                            }
                          }}
                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                        <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs text-slate-700 font-bold overflow-hidden shrink-0">
                          {u.profilePicture ? (
                            <img
                              src={`${API_BASE_URL}${u.profilePicture}`}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            u.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {u.name}
                          </span>
                          <span className="text-[10px] text-slate-500 truncate">
                            {u.designation || u.role}
                          </span>
                        </div>
                      </label>
                    ))}
                    {users?.length === 0 && (
                      <p className="text-slate-400 text-center py-4 text-xs">
                        No other users available
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="border-t border-slate-200 px-4 sm:px-5 py-3 flex justify-end gap-2 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => setShowGroupModal(false)}
                  disabled={
                    createGroupMutation.isPending || updateGroupMutation.isPending
                  }
                  className={`${tokens.btnSecondary} px-4 py-2 text-xs`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    createGroupMutation.isPending || updateGroupMutation.isPending
                  }
                  className={`${tokens.btnPrimary} px-4 py-2 text-xs`}
                >
                  {(createGroupMutation.isPending ||
                    updateGroupMutation.isPending) && (
                      <span className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    )}
                  <span>
                    {createGroupMutation.isPending || updateGroupMutation.isPending
                      ? 'Saving…'
                      : isEditingGroup
                        ? 'Save Changes'
                        : 'Create Group'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Chat;