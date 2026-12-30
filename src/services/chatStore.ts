import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: number
}

export interface Conversation {
  id: string
  title: string
  messages: Message[]
  updatedAt: number
}

interface ChatState {
  conversations: Conversation[]
  activeConversationId: string | null

  createConversation: () => string
  selectConversation: (id: string) => void
  addMessage: (conversationId: string, message: Message) => void
  clearConversations: () => void
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      activeConversationId: null,

      // ==========================================
      // CRIAR CONVERSA
      // ==========================================

      createConversation: () => {
        const id =
          typeof crypto !== 'undefined' &&
          typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`

        const conversation: Conversation = {
          id,
          title: 'Nova conversa',
          messages: [],
          updatedAt: Date.now(),
        }

        set((state) => ({
          conversations: [
            conversation,
            ...state.conversations,
          ],
          activeConversationId: id,
        }))

        return id
      },

      // ==========================================
      // SELECIONAR CONVERSA
      // ==========================================

      selectConversation: (id) => {
        const exists = get().conversations.some(
          (conversation) => conversation.id === id
        )

        if (exists) {
          set({ activeConversationId: id })
        }
      },

      // ==========================================
      // ADICIONAR MENSAGEM
      // ==========================================

      addMessage: (conversationId, message) => {
        set((state) => ({
          conversations: state.conversations.map(
            (conversation) => {
              if (conversation.id !== conversationId) {
                return conversation
              }

              const isFirstUserMessage =
                conversation.messages.length === 0 &&
                message.role === 'user'

              const title = isFirstUserMessage
                ? message.content.trim().slice(0, 45) ||
                  'Nova conversa'
                : conversation.title

              return {
                ...conversation,
                title,
                messages: [
                  ...conversation.messages,
                  message,
                ],
                updatedAt: Date.now(),
              }
            }
          ),
        }))
      },

      // ==========================================
      // LIMPAR CONVERSAS
      // ==========================================

      clearConversations: () => {
        set({
          conversations: [],
          activeConversationId: null,
        })
      },
    }),

    {
      name: 'quantum-chat-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
)