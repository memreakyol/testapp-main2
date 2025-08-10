import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { ArrowLeft, Send, Plus, Clock, Star } from 'lucide-react-native';
import { Colors } from '@/constants/Colors';
import { MessagingService } from '@/lib/messaging';
import { Message } from '@/lib/supabase';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';

export default function ChatScreen() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [match, setMatch] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    if (user && matchId) {
      loadMessages();
      loadMatchDetails();
      
      // Setup real-time subscription
      const subscription = supabase
        .channel(`match-${matchId}`)
        .on('postgres_changes', 
          { 
            event: 'INSERT', 
            schema: 'public', 
            table: 'messages',
            filter: `match_id=eq.${matchId}`
          }, 
          (payload) => {
            setMessages(prev => [...prev, payload.new as Message]);
            // Auto-scroll to bottom
            setTimeout(() => {
              flatListRef.current?.scrollToEnd({ animated: true });
            }, 100);
          }
        )
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [user, matchId]);

  const loadMessages = async () => {
    if (!user || !matchId) return;

    try {
      const messageData = await MessagingService.getMessages(matchId, user.id);
      setMessages(messageData);
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  const loadMatchDetails = async () => {
    if (!user || !matchId) return;

    try {
      const { data, error } = await supabase
        .from('matches')
        .select(`
          *,
          user_a:users!user_a_id(id, profiles(display_name)),
          user_b:users!user_b_id(id, profiles(display_name)),
          photos_a:photos!user_a_id(url, is_primary, order_index),
          photos_b:photos!user_b_id(url, is_primary, order_index)
        `)
        .eq('id', matchId)
        .single();

      if (error) throw error;

      const otherUser = data.user_a_id === user.id ? data.user_b : data.user_a;
      const otherUserPhotos = data.user_a_id === user.id ? data.photos_b : data.photos_a;

      setMatch({
        ...data,
        other_user: {
          ...otherUser,
          photos: otherUserPhotos || [],
        }
      });
    } catch (error) {
      console.error('Error loading match details:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !user || !matchId || sending) return;

    setSending(true);
    try {
      const result = await MessagingService.sendMessage(matchId, user.id, newMessage.trim());
      
      if (result.success) {
        setNewMessage('');
        // Message will be added via real-time subscription
      } else {
        Alert.alert('Hata', result.error || 'Mesaj gönderilemedi');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      Alert.alert('Hata', 'Mesaj gönderilemedi');
    } finally {
      setSending(false);
    }
  };

  const handleExtendMatch = async () => {
    if (!user || !matchId) return;

    Alert.alert(
      'Süre Uzat',
      'Bu eşleşmeye 24 saat daha süre eklemek istiyor musun?',
      [
        { text: 'İptal', style: 'cancel' },
        { 
          text: 'Uzat', 
          onPress: async () => {
            const result = await MessagingService.extendMatch(matchId, user.id);
            if (result.success) {
              Alert.alert('Başarılı', '24 saat eklendi!');
              loadMatchDetails();
            } else {
              Alert.alert('Hata', result.error || 'Süre uzatılamadı');
            }
          }
        }
      ]
    );
  };

  const renderMessage = ({ item: message }: { item: Message }) => {
    const isFromMe = message.from_user_id === user?.id;
    
    return (
      <View style={[
        styles.messageContainer,
        isFromMe ? styles.myMessageContainer : styles.theirMessageContainer
      ]}>
        <View style={[
          styles.messageBubble,
          isFromMe ? styles.myMessageBubble : styles.theirMessageBubble
        ]}>
          {message.media_url ? (
            <Image source={{ uri: message.media_url }} style={styles.messageImage} />
          ) : (
            <Text style={[
              styles.messageText,
              isFromMe ? styles.myMessageText : styles.theirMessageText
            ]}>
              {message.body}
            </Text>
          )}
        </View>
        <Text style={styles.messageTime}>
          {new Date(message.created_at).toLocaleTimeString('tr-TR', { 
            hour: '2-digit', 
            minute: '2-digit' 
          })}
        </Text>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Sohbet yükleniyor...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const otherUserPhoto = match?.other_user?.photos?.find(p => p.is_primary) || match?.other_user?.photos?.[0];
  const hoursUntilExpiry = match?.expires_at 
    ? Math.max(0, Math.floor((new Date(match.expires_at).getTime() - Date.now()) / (1000 * 60 * 60)))
    : null;

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView 
        style={styles.content} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <ArrowLeft size={24} color={Colors.gray600} />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.headerUser}>
            <Image
              source={{ 
                uri: otherUserPhoto?.url || 'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg' 
              }}
              style={styles.headerPhoto}
              resizeMode="cover"
            />
            <Text style={styles.headerName} numberOfLines={1}>
              {match?.other_user?.profiles?.display_name || 'Kullanıcı'}
            </Text>
          </TouchableOpacity>

          <View style={styles.headerActions}>
            {hoursUntilExpiry && hoursUntilExpiry < 24 && (
              <TouchableOpacity 
                style={styles.extendButton}
                onPress={handleExtendMatch}
              >
                <Clock size={16} color={Colors.warning} />
                <Text style={styles.extendText}>{hoursUntilExpiry}s</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Messages */}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={item => item.id}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />

        {/* First Message Helper */}
        {messages.length === 0 && match?.female_first_message_required && (
          <View style={styles.firstMessageHelper}>
            {match.other_user?.profiles?.opening_move_question ? (
              <View style={styles.openingMoveCard}>
                <Star size={20} color={Colors.secondary} />
                <Text style={styles.openingMoveQuestion}>
                  {match.other_user.profiles.opening_move_question}
                </Text>
              </View>
            ) : (
              <Text style={styles.helperText}>
                Bu eşleşmede kadın ilk mesajı gönderiyor 💫
              </Text>
            )}
          </View>
        )}

        {/* Input Area */}
        <View style={styles.inputArea}>
          <TouchableOpacity style={styles.attachButton}>
            <Plus size={24} color={Colors.gray600} />
          </TouchableOpacity>
          
          <TextInput
            style={styles.messageInput}
            placeholder="Mesaj yaz..."
            placeholderTextColor={Colors.gray500}
            value={newMessage}
            onChangeText={setNewMessage}
            multiline
            maxLength={1000}
          />
          
          <TouchableOpacity
            style={[
              styles.sendButton,
              (!newMessage.trim() || sending) && styles.disabledSendButton
            ]}
            onPress={handleSendMessage}
            disabled={!newMessage.trim() || sending}
          >
            <Send size={20} color={Colors.white} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.gray200,
    gap: 15,
  },
  headerUser: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerPhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  headerName: {
    fontSize: 18,
    fontWeight: '600',
    color: Colors.gray900,
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  extendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.warningLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  extendText: {
    fontSize: 12,
    color: Colors.warning,
    fontWeight: '600',
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    padding: 15,
  },
  messageContainer: {
    marginBottom: 12,
    maxWidth: '80%',
  },
  myMessageContainer: {
    alignSelf: 'flex-end',
  },
  theirMessageContainer: {
    alignSelf: 'flex-start',
  },
  messageBubble: {
    padding: 12,
    borderRadius: 18,
    marginBottom: 4,
  },
  myMessageBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 6,
  },
  theirMessageBubble: {
    backgroundColor: Colors.gray200,
    borderBottomLeftRadius: 6,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
  },
  myMessageText: {
    color: Colors.white,
  },
  theirMessageText: {
    color: Colors.gray900,
  },
  messageImage: {
    width: 200,
    height: 150,
    borderRadius: 12,
  },
  messageTime: {
    fontSize: 11,
    color: Colors.gray500,
    alignSelf: 'flex-end',
  },
  firstMessageHelper: {
    margin: 15,
    padding: 16,
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    alignItems: 'center',
  },
  helperText: {
    fontSize: 14,
    color: Colors.primary,
    textAlign: 'center',
    fontWeight: '500',
  },
  openingMoveCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  openingMoveQuestion: {
    fontSize: 14,
    color: Colors.secondary,
    fontWeight: '600',
    flex: 1,
  },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.gray200,
    gap: 10,
  },
  attachButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageInput: {
    flex: 1,
    backgroundColor: Colors.gray100,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxHeight: 100,
    fontSize: 16,
    color: Colors.gray900,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledSendButton: {
    backgroundColor: Colors.gray300,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 18,
    color: Colors.gray600,
  },
});