import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from './api/client';
import { useAuth } from './context/AuthContext';
import AuthScreen from './components/AuthScreen/AuthScreen';
import Sidebar from './components/Sidebar/Sidebar';
import ChatHeader from './components/ChatHeader/ChatHeader';
import MessageList from './components/MessageList/MessageList';
import ChatInput from './components/ChatInput/ChatInput';
import './App.css';

function App() {
  const { user, isCheckingAuth, logout, clearUser, setAuthError } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchConversations = useCallback(async () => {
    try {
      const response = await api.get('/chat/conversations');
      if (response.data.success) {
        setConversations(response.data.data || []);
      }
    } catch (error) {
      if (error.response?.status === 401) {
        setConversations([]);
        clearUser();
        return;
      }
      console.error('Error fetching conversations:', error);
    }
  }, [clearUser]);

  useEffect(() => {
    if (user) {
      fetchConversations();
    } else {
      setConversations([]);
    }
  }, [user, fetchConversations]);

  useEffect(() => {
    scrollToBottom();
  }, [conversations, isLoading]);

  const handleLogout = async () => {
    await logout();
    setConversations([]);
  };

  const handleSendMessage = async question => {
    // Optimistically add user message
    const tempUserMessage = {
      id: Date.now(),
      role: 'user',
      content: question,
    };
    setConversations(prev => [...prev, tempUserMessage]);
    setIsLoading(true);

    try {
      const response = await api.post('/chat/conversations', {
        question,
      });
      if (response.data.success) {
        const { userConversation, assistantConversation } = response.data.data;
        // Replace temp message with real ones
        setConversations(prev => {
          const filtered = prev.filter(msg => msg.id !== tempUserMessage.id);
          return [...filtered, userConversation, assistantConversation];
        });
      }
    } catch (error) {
      if (error.response?.status === 401) {
        setAuthError('Your session expired. Please sign in again.');
        setConversations([]);
        clearUser();
        return;
      }

      console.error('Error posting conversation:', error);

      // Extract error message from backend response or use a realistic fallback
      const errorMessage =
        error.response?.data?.message ||
        'There was an error generating a response.';

      // Add error message to chat
      const errorConversation = {
        id: Date.now() + 1,
        role: 'assistant',
        content: errorMessage,
      };

      setConversations(prev => [...prev, errorConversation]);
    } finally {
      setIsLoading(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className='auth-loading'>
        <div className='auth-loading-spinner' aria-label='Loading session' />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className='app'>
      <Sidebar user={user} onLogout={handleLogout} />

      <main className='chat'>
        <ChatHeader user={user} onLogout={handleLogout} />

        <MessageList
          conversations={conversations}
          isLoading={isLoading}
          messagesEndRef={messagesEndRef}
        />

        <ChatInput
          handleSendMessage={handleSendMessage}
          isLoading={isLoading}
        />
      </main>
    </div>
  );
}

export default App;
