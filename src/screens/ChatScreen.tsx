import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { authenticatedFetch, clearStoredAuth, refreshAccessToken } from '../services/api.helper';
import './polyfill';

interface ChatShortInfo {
  id: string;
  tripName: string;
  guideEmail: string;
  participantCount: number;
  createdAt: string;
  unreadCount: number;
}

interface MessageResponse {
  serialNumber: number;
  sender: string;
  content: string;
  timestamp: string;
  isRead: boolean;
}

interface ChatResponse {
  id: string;
  tripName: string;
  createdAt: string;
  messages: MessageResponse[];
}

// Android emulator local chat backend:
// const CHAT_API_BASE_URL = 'http://10.0.2.2:9000/api/chats';
// const CHAT_WS_URL = 'ws://10.0.2.2:9000/ws-chat';
const CHAT_API_BASE_URL = 'http://192.168.1.144:9000/api/chats';
const CHAT_WS_URL = 'ws://192.168.1.144:9000/ws-chat';

export default function ChatScreen() {
  const { tokens, user } = useAuth();
  const [chatList, setChatList] = useState<ChatShortInfo[]>([]);
  const [activeChat, setActiveChat] = useState<ChatResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [chatDetailsLoading, setChatDetailsLoading] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [listRefreshing, setListRefreshing] = useState(false);
  const [messagesRefreshing, setMessagesRefreshing] = useState(false);
  const [listError, setListError] = useState('');

  const stompClient = useRef<Client | null>(null);
  const subscriptionRef = useRef<StompSubscription | null>(null);
  const flatListRef = useRef<FlatList<MessageResponse>>(null);

  const loadChatList = useCallback(async () => {
    if (!tokens) {
      setChatList([]);
      setSelectedId(null);
      setListError('');
      setLoading(false);
      return;
    }

    try {
      setListError('');
      const response = await authenticatedFetch(CHAT_API_BASE_URL);

      if (response.status === 204 || response.status === 404) {
        setChatList([]);
        return;
      }

      if (!response.ok) {
        const responseText = await response.text().catch(() => '');
        throw new Error(
          `Не удалось загрузить список чатов: HTTP ${response.status}${responseText ? `, ${responseText}` : ''}`,
        );
      }

      const parsedData = await response.json().catch(() => []);
      const normalizedData = Array.isArray(parsedData)
        ? parsedData
        : Array.isArray(parsedData?.content)
          ? parsedData.content
          : [];

      setChatList(normalizedData);
    } catch (error) {
      console.error('Ошибка загрузки списка чатов', error);
      setListError('Не удалось загрузить список чатов. Потяните вниз, чтобы повторить.');
      setChatList([]);
    } finally {
      setLoading(false);
    }
  }, [tokens]);

  const loadChatDetails = useCallback(async (chatId: string) => {
    setChatDetailsLoading(true);

    try {
      const response = await authenticatedFetch(`${CHAT_API_BASE_URL}/info/${chatId}`);

      if (!response.ok) {
        const responseText = await response.text().catch(() => '');
        throw new Error(
          `Не удалось загрузить сообщения чата: HTTP ${response.status}${responseText ? `, ${responseText}` : ''}`,
        );
      }

      const data: ChatResponse = await response.json();
      setActiveChat(data);
    } catch (error) {
      console.error('Ошибка загрузки деталей чата', error);
      setActiveChat(null);
    } finally {
      setChatDetailsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!tokens?.accessToken) {
      console.log('[ChatScreen] STOMP skipped: no access token');
      setIsConnected(false);
      subscriptionRef.current?.unsubscribe();
      subscriptionRef.current = null;
      stompClient.current?.deactivate();
      stompClient.current = null;
      return;
    }

    const client = new Client({
      brokerURL: CHAT_WS_URL,
      connectHeaders: {
        Authorization: `Bearer ${tokens.accessToken}`,
      },
      debug: message => {
        console.log('[ChatScreen][STOMP]', message);
      },
      forceBinaryWSFrames: true,
      appendMissingNULLonIncoming: true,
      connectionTimeout: 10000,
      reconnectDelay: 5000,
      onConnect: () => {
        console.log('[ChatScreen] STOMP connected');
        setIsConnected(true);
      },
      onDisconnect: () => {
        console.log('[ChatScreen] STOMP disconnected');
        setIsConnected(false);
      },
      onWebSocketClose: event => {
        console.log(
          '[ChatScreen] WebSocket closed',
          JSON.stringify({
            code: event.code,
            reason: event.reason,
            wasClean: event.wasClean,
          }),
        );
        setIsConnected(false);
      },
      onWebSocketError: event => {
        console.log('[ChatScreen] WebSocket error', JSON.stringify(event));
        setIsConnected(false);
      },
      onUnhandledFrame: frame => {
        console.log(
          '[ChatScreen] Unhandled STOMP frame',
          JSON.stringify({
            command: frame.command,
            headers: frame.headers,
            body: frame.body,
          }),
        );
      },
      onStompError: async frame => {
        const errorMessage = frame.headers.message || '';
        console.log(
          '[ChatScreen] STOMP error',
          JSON.stringify({
            message: errorMessage,
            body: frame.body,
            command: frame.command,
          }),
        );
        const shouldRefresh =
          errorMessage.includes('401') ||
          errorMessage.includes('403') ||
          errorMessage.toLowerCase().includes('expired');

        if (shouldRefresh) {
          const newAccessToken = await refreshAccessToken();

          if (newAccessToken && stompClient.current) {
            stompClient.current.connectHeaders = {
              Authorization: `Bearer ${newAccessToken}`,
            };
            stompClient.current.deactivate();
            stompClient.current.activate();
            return;
          }

          await clearStoredAuth();
        }

        console.error('STOMP error', errorMessage);
        setIsConnected(false);
      },
    });

    stompClient.current = client;
    console.log('[ChatScreen] Activating STOMP client');
    client.activate();

    return () => {
      console.log('[ChatScreen] Cleaning up STOMP client');
      subscriptionRef.current?.unsubscribe();
      subscriptionRef.current = null;
      client.deactivate();
      if (stompClient.current === client) {
        stompClient.current = null;
      }
    };
  }, [tokens?.accessToken]);

  useEffect(() => {
    loadChatList();
  }, [loadChatList]);

  const subscribeToChat = (client: Client, chatId: string) => {
    console.log('[ChatScreen] Subscribing to chat', chatId);
    subscriptionRef.current?.unsubscribe();
    subscriptionRef.current = client.subscribe(`/topic/chat/${chatId}`, (message: IMessage) => {
      console.log('[ChatScreen] Message received', message.body);
      const receivedMessage: MessageResponse = JSON.parse(message.body);

      setActiveChat(prev => {
        if (!prev || prev.id !== chatId) {
          return prev;
        }

        const alreadyExists = prev.messages.some(
          item =>
            item.serialNumber === receivedMessage.serialNumber &&
            item.timestamp === receivedMessage.timestamp &&
            item.sender === receivedMessage.sender,
        );

        if (alreadyExists) {
          return prev;
        }

        return {
          ...prev,
          messages: [...prev.messages, receivedMessage],
        };
      });
    });
  };

  useEffect(() => {
    if (!selectedId) {
      subscriptionRef.current?.unsubscribe();
      subscriptionRef.current = null;
      setActiveChat(null);
      return;
    }

    loadChatDetails(selectedId);

    if (isConnected && stompClient.current) {
      subscribeToChat(stompClient.current, selectedId);
    }
  }, [isConnected, loadChatDetails, selectedId]);

  useEffect(() => {
    if (activeChat?.messages.length) {
      requestAnimationFrame(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      });
    }
  }, [activeChat?.messages.length]);

  const handleRefreshChatList = async () => {
    setListRefreshing(true);
    try {
      await loadChatList();
    } finally {
      setListRefreshing(false);
    }
  };

  const handleRefreshMessages = async () => {
    if (!selectedId) {
      return;
    }

    setMessagesRefreshing(true);
    try {
      await loadChatDetails(selectedId);
    } finally {
      setMessagesRefreshing(false);
    }
  };

  const handleSend = () => {
    const content = newMessage.trim();

    if (!content || !selectedId || !isConnected || !stompClient.current || !user?.email) {
      console.log(
        '[ChatScreen] Send skipped',
        JSON.stringify({
          hasContent: Boolean(content),
          selectedId,
          isConnected,
          hasClient: Boolean(stompClient.current),
          userEmail: user?.email ?? null,
        }),
      );
      return;
    }

    console.log('[ChatScreen] Publishing message', JSON.stringify({ selectedId, sender: user.email, content }));
    stompClient.current.publish({
      destination: `/app/chat/${selectedId}/send`,
      body: JSON.stringify({
        content,
        sender: user.email,
      }),
    });

    setNewMessage('');
  };

  const renderChatItem = ({ item }: { item: ChatShortInfo }) => {
    const isActive = item.id === selectedId;

    return (
      <Pressable
        style={[styles.chatItem, isActive && styles.chatItemActive]}
        onPress={() => setSelectedId(item.id)}
      >
        <Text style={styles.chatTripName}>{item.tripName}</Text>
      </Pressable>
    );
  };

  const renderMessage = ({ item }: { item: MessageResponse }) => {
    const isMine = item.sender === user?.email;

    return (
      <View style={[styles.messageBubble, isMine ? styles.myMessage : styles.theirMessage]}>
        {!isMine ? <Text style={styles.senderLabel}>{item.sender}</Text> : null}
        <Text style={styles.messageText}>{item.content}</Text>
        <Text style={styles.messageTime}>
          {new Date(item.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
          {isMine ? (item.isRead ? ' ✓✓' : ' ✓') : ''}
        </Text>
      </View>
    );
  };

  if (!tokens) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.placeholder}>
          <Text style={styles.placeholderTitle}>Сообщения</Text>
          <Text style={styles.placeholderText}>Войдите, чтобы открыть сообщения.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!selectedId) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Сообщения</Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color="#2D5016" style={styles.loader} />
        ) : (
          <>
            {listError ? <Text style={styles.listErrorText}>{listError}</Text> : null}
            <FlatList
              data={chatList}
              keyExtractor={item => item.id}
              renderItem={renderChatItem}
              refreshControl={
                <RefreshControl
                  refreshing={listRefreshing}
                  onRefresh={handleRefreshChatList}
                  tintColor="#2D5016"
                />
              }
              ListEmptyComponent={<Text style={styles.emptyText}>У вас пока нет чатов</Text>}
            />
          </>
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
        keyboardVerticalOffset={90}
      >
        <View style={styles.chatHeader}>
          <Pressable onPress={() => setSelectedId(null)}>
            <Text style={styles.backBtn}>← Назад</Text>
          </Pressable>
          <View style={styles.chatHeaderTextWrap}>
            <Text style={styles.headerTitle}>{activeChat?.tripName || 'Сообщения'}</Text>
          </View>
        </View>

        {chatDetailsLoading ? (
          <View style={styles.placeholder}>
            <ActivityIndicator size="large" color="#2D5016" />
            <Text style={styles.placeholderText}>Загрузка сообщений...</Text>
          </View>
        ) : (
          <>
            <FlatList
              ref={flatListRef}
              data={activeChat?.messages || []}
              keyExtractor={(item, index) =>
                `${item.serialNumber || index}-${item.timestamp}-${item.sender}`
              }
              renderItem={renderMessage}
              contentContainerStyle={styles.messagesList}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              refreshControl={
                <RefreshControl
                  refreshing={messagesRefreshing}
                  onRefresh={handleRefreshMessages}
                  tintColor="#2D5016"
                />
              }
              ListEmptyComponent={<Text style={styles.emptyText}>Сообщений пока нет</Text>}
            />

            <View style={styles.inputArea}>
              <TextInput
                style={styles.input}
                placeholder="Напишите сообщение..."
                value={newMessage}
                onChangeText={setNewMessage}
                onSubmitEditing={handleSend}
                returnKeyType="send"
                blurOnSubmit={false}
              />
              <Pressable
                style={[
                  styles.sendBtn,
                  (!isConnected || !newMessage.trim()) && styles.sendBtnDisabled,
                ]}
                onPress={handleSend}
                disabled={!isConnected || !newMessage.trim()}
                hitSlop={8}
              >
                <Text style={styles.sendBtnText}>➔</Text>
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#F5F6F3' },
  header: {
    padding: 18,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E7ECE2',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#22301A',
  },
  loader: {
    marginTop: 24,
  },
  chatItem: {
    marginHorizontal: 14,
    marginTop: 12,
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7ECE2',
  },
  chatItemActive: {
    borderColor: '#2D5016',
    backgroundColor: '#F7FBF3',
  },
  chatTripName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#22301A',
  },
  chatHeader: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E7ECE2',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  chatHeaderTextWrap: {
    flex: 1,
  },
  backBtn: {
    color: '#2D5016',
    fontSize: 15,
    fontWeight: '800',
  },
  messagesList: {
    padding: 14,
    paddingBottom: 20,
  },
  messageBubble: {
    maxWidth: '82%',
    padding: 12,
    borderRadius: 18,
    marginBottom: 10,
  },
  myMessage: {
    alignSelf: 'flex-end',
    backgroundColor: '#E5F3DA',
  },
  theirMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
  },
  senderLabel: {
    fontSize: 11,
    color: '#9A6A12',
    fontWeight: '700',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
    color: '#22301A',
  },
  messageTime: {
    marginTop: 6,
    fontSize: 11,
    color: '#7E8778',
    alignSelf: 'flex-end',
  },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E7ECE2',
  },
  input: {
    flex: 1,
    minHeight: 44,
    borderRadius: 20,
    backgroundColor: '#F1F3EE',
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#22301A',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2D5016',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#A8B09F',
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  placeholderTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#22301A',
    marginBottom: 8,
  },
  placeholderText: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22,
    color: '#65705E',
    textAlign: 'center',
  },
  emptyText: {
    paddingTop: 18,
    fontSize: 15,
    color: '#65705E',
    textAlign: 'center',
  },
  listErrorText: {
    paddingHorizontal: 16,
    paddingTop: 16,
    fontSize: 14,
    lineHeight: 20,
    color: '#BC2D2D',
    textAlign: 'center',
  },
});
