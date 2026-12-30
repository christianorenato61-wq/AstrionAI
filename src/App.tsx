import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { User } from 'firebase/auth'
import ReactMarkdown from 'react-markdown'
import {
  Activity,
  ArrowUp,
  Bot,
  Check,
  ChevronDown,
  ImagePlus,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react'

import quantumLogo from '../Icons/QuantumP.png'

import {
  observeAuth,
  logoutUser,
  registerUser,
  loginUser,
  loginWithGoogle,
  resetPassword,
} from './services/authService'

import { useChatStore, type Message } from './services/chatStore'
import {
  sendToAI,
  generateImage,
} from './services/aiService'

import './App.css'

interface AIModel {
  id: string
  name: string
}

type AuthMode = 'login' | 'register' | 'reset'

const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3001'
).replace(/\/$/, '')

function getError(error: unknown): string {
  if (error instanceof TypeError && /fetch/i.test(error.message)) {
    return 'Não foi possível conectar ao servidor. Verifique se o backend está funcionando na porta 3001.'
  }

  return error instanceof Error
    ? error.message
    : 'Ocorreu um erro inesperado.'
}

// ==========================================
// TELA DE AUTENTICAÇÃO
// ==========================================

function AuthScreen() {
  const [mode, setMode] = useState<AuthMode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      if (mode === 'register') {
        await registerUser(email, password, name)
        setSuccess('Conta criada! Verifique seu e-mail.')
        setMode('login')
      } else if (mode === 'login') {
        await loginUser(email, password)
      } else {
        await resetPassword(email)
        setSuccess('E-mail de recuperação enviado.')
      }
    } catch (err) {
      setError(getError(err))
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogle() {
    setError('')
    setLoading(true)

    try {
      await loginWithGoogle()
    } catch (err) {
      setError(getError(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-logo">
          <img src={quantumLogo} alt="Astrion" />
        </div>

        <h1 className="auth-heading">Astrion</h1>
        <p>Seu espaço de inteligência artificial.</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Seu nome"
              required
            />
          )}

          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="E-mail"
            required
          />

          {mode !== 'reset' && (
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Senha"
              minLength={6}
              required
            />
          )}

          {error && <p className="auth-error">{error}</p>}
          {success && <p className="auth-success">{success}</p>}

          <button className="auth-submit" disabled={loading}>
            {loading
              ? 'Aguarde...'
              : mode === 'register'
                ? 'Criar conta'
                : mode === 'reset'
                  ? 'Recuperar senha'
                  : 'Entrar'}
          </button>
        </form>

        {mode === 'login' && (
          <button
            className="text-button"
            onClick={() => setMode('reset')}
          >
            Esqueci minha senha
          </button>
        )}

        <button
          className="google-button"
          onClick={handleGoogle}
          disabled={loading}
        >
          <span>G</span> Continuar com Google
        </button>

        <p className="auth-footer">
          {mode === 'login'
            ? 'Não tem uma conta?'
            : 'Já tem uma conta?'}{' '}

          <button
            className="text-button"
            onClick={() => {
              setError('')
              setSuccess('')
              setMode(mode === 'login' ? 'register' : 'login')
            }}
          >
            {mode === 'login' ? 'Criar conta' : 'Entrar'}
          </button>
        </p>

        {mode === 'reset' && (
          <button
            className="text-button"
            onClick={() => setMode('login')}
          >
            Voltar ao login
          </button>
        )}
      </section>
    </main>
  )
}

// ==========================================
// APLICATIVO PRINCIPAL
// ==========================================

function ChatApp({ user }: { user: User }) {
  const [models, setModels] = useState<AIModel[]>([])
  const [selectedModel, setSelectedModel] = useState('')
  const [modelsLoading, setModelsLoading] = useState(true)
  const [modelMenu, setModelMenu] = useState(false)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const [imageMode, setImageMode] = useState(false)

  const [generatedImages, setGeneratedImages] = useState<
    Record<string, string>
  >({})

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem('quantum-theme') !== 'light'
  )

  const [sidebarOpen, setSidebarOpen] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const conversations = useChatStore((state) => state.conversations)

  const activeConversationId = useChatStore(
    (state) => state.activeConversationId
  )

  const createConversation = useChatStore(
    (state) => state.createConversation
  )

  const selectConversation = useChatStore(
    (state) => state.selectConversation
  )

  const addMessage = useChatStore((state) => state.addMessage)

  const clearConversations = useChatStore(
    (state) => state.clearConversations
  )

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId
  )

  const messages = activeConversation?.messages ?? []

  // ==========================================
  // TEMA
  // ==========================================

  useEffect(() => {
    localStorage.setItem('quantum-theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  // ==========================================
  // CARREGAR MODELOS
  // ==========================================

  useEffect(() => {
    async function loadModels() {
      try {
        const response = await fetch(`${API_URL}/api/models`, {
          credentials: 'include',
        })

        if (!response.ok) {
          throw new Error(
            `Não foi possível carregar os modelos. Erro ${response.status}.`
          )
        }

        const data: unknown = await response.json()

        const list = Array.isArray(data)
          ? data
          : typeof data === 'object' &&
              data !== null &&
              'models' in data
            ? (data as { models: unknown }).models
            : []

        if (!Array.isArray(list)) {
          throw new Error('Lista de modelos inválida.')
        }

        const parsed = list
          .map((item: unknown) => {
            if (typeof item === 'string') {
              return { id: item, name: item }
            }

            if (
              typeof item === 'object' &&
              item !== null &&
              'id' in item &&
              typeof item.id === 'string'
            ) {
              const model = item as {
                id: string
                name?: string
              }

              return {
                id: model.id,
                name: model.name || model.id,
              }
            }

            return null
          })
          .filter((item): item is AIModel => item !== null)

        setModels(parsed)

        if (parsed.length > 0) {
          setSelectedModel(parsed[0].id)
        } else {
          setError('Nenhum modelo foi encontrado no servidor.')
        }
      } catch (err) {
        setError(getError(err))
      } finally {
        setModelsLoading(false)
      }
    }

    void loadModels()
  }, [])

  // ==========================================
  // ROLAR PARA A ÚLTIMA MENSAGEM
  // ==========================================

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: 'smooth',
    })
  }, [messages, sending, generatedImages])

  // ==========================================
  // NOVA CONVERSA
  // ==========================================

  function newChat() {
    createConversation()
    setError('')
    setImageMode(false)
    setSidebarOpen(false)
  }

  // ==========================================
  // ENVIAR MENSAGEM OU GERAR IMAGEM
  // ==========================================

  async function handleSend(
    event?: FormEvent<HTMLFormElement>,
    suggestion?: string
  ) {
    event?.preventDefault()

    const text = (suggestion ?? message).trim()

    if (!text || sending) return

    if (!imageMode && !selectedModel) {
      setError('Nenhum modelo disponível. Verifique o servidor.')
      return
    }

    setError('')

    let conversationId = activeConversationId

    if (
      !conversationId ||
      !conversations.some(
        (conversation) => conversation.id === conversationId
      )
    ) {
      conversationId = createConversation()
    }

    const previousMessages =
      conversations.find(
        (conversation) => conversation.id === conversationId
      )?.messages ?? []

    const history = previousMessages.map((item) => ({
      role: item.role,
      content: item.content,
    }))

    const isImageGeneration = imageMode

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: isImageGeneration
        ? `🎨 Criar imagem: ${text}`
        : text,
      createdAt: Date.now(),
    }

    addMessage(conversationId, userMessage)

    setMessage('')
    setSending(true)

    try {
      if (isImageGeneration) {
        const result = await generateImage(text)

        const imageMessageId = crypto.randomUUID()

        addMessage(conversationId, {
          id: imageMessageId,
          role: 'assistant',
          content: 'Imagem criada com sucesso!',
          createdAt: Date.now(),
        })

        setGeneratedImages((previous) => ({
          ...previous,
          [imageMessageId]: result.image,
        }))

        setImageMode(false)
        return
      }

      const result = await sendToAI({
        message: text,
        conversationId,
        model: selectedModel,
        history,
      })

      addMessage(conversationId, {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: result.content,
        createdAt: Date.now(),
      })

    } catch (err) {
      setError(getError(err))
    } finally {
      setSending(false)
      textareaRef.current?.focus()
    }
  }

  // ==========================================
  // SAIR DA CONTA
  // ==========================================

  async function handleLogout() {
    try {
      await logoutUser()
    } catch (err) {
      setError(getError(err))
    }
  }

  // ==========================================
  // INTERFACE
  // ==========================================

  return (
    <div className={`quantum-app ${darkMode ? '' : 'light'}`}>
      {sidebarOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Fechar menu"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* MENU LATERAL */}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="brand">
            <div className="logo-icon">
              <img src={quantumLogo} alt="Astrion" />
            </div>

            <span>Astrion</span>
          </div>

          <button
            className="icon-button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Fechar menu"
          >
            <X size={19} />
          </button>
        </div>

        <button className="new-chat-button" onClick={newChat}>
          <Plus size={19} />
          Nova conversa
        </button>

        <div className="history-title">Suas conversas</div>

        <div className="conversation-list">
          {conversations.map((conversation) => (
            <div
              className={`conversation-item ${
                conversation.id === activeConversationId ? 'active' : ''
              }`}
              key={conversation.id}
            >
              <button
                className="conversation-select"
                onClick={() => {
                  selectConversation(conversation.id)
                  setSidebarOpen(false)
                }}
              >
                <MessageSquare size={16} />
                <span>{conversation.title}</span>
              </button>
            </div>
          ))}
        </div>

        <div className="sidebar-bottom">
          <button
            className="sidebar-action"
            onClick={() => setDarkMode(!darkMode)}
          >
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            {darkMode ? 'Modo claro' : 'Modo escuro'}
          </button>

          <button
            className="sidebar-action"
            onClick={() => {
              if (
                window.confirm('Apagar todo o histórico de conversas?')
              ) {
                clearConversations()
                setGeneratedImages({})
              }
            }}
          >
            <Trash2 size={18} />
            Limpar histórico
          </button>

          <div className="user-profile">
            <div className="avatar">
              {user.displayName?.[0] ||
                user.email?.[0] || <UserIcon size={18} />}
            </div>

            <div className="user-info">
              <strong>{user.displayName || 'Usuário'}</strong>
              <span>{user.email}</span>
            </div>

            <button
              className="icon-button"
              onClick={handleLogout}
              title="Sair"
              aria-label="Sair da conta"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}

      <main className="chat-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu size={21} />
            </button>

            <div className="model-selector">
              <button
                className="model-button"
                onClick={() => setModelMenu(!modelMenu)}
              >
                <Bot size={19} />

                {modelsLoading
                  ? 'Carregando modelos...'
                  : models.find(
                      (model) => model.id === selectedModel
                    )?.name || 'Selecionar modelo'}

                <ChevronDown size={16} />
              </button>

              {modelMenu && (
                <div className="model-dropdown">
                  {models.map((model) => (
                    <button
                      key={model.id}
                      onClick={() => {
                        setSelectedModel(model.id)
                        setModelMenu(false)
                      }}
                    >
                      <span>{model.name}</span>

                      {selectedModel === model.id && (
                        <Check size={16} />
                      )}
                    </button>
                  ))}

                  {!models.length && (
                    <p>Nenhum modelo encontrado.</p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="topbar-right">
            <span className="online-indicator">
              <Activity size={14} />
              Astrion
            </span>
          </div>
        </header>

        {/* CONVERSA */}

        <section className="chat-content">
          {messages.length === 0 ? (
            <div className="welcome-screen">
              <div className="welcome-icon">
                <Sparkles size={32} />
              </div>

              <h1>Como posso ajudar?</h1>

              <p>
                Explore ideias, tire dúvidas e crie algo incrível.
              </p>

              <div className="suggestion-grid">
                {[
                  'Explique inteligência artificial de forma simples',
                  'Me ajude a criar um projeto',
                  'Escreva um texto criativo',
                  'Ensine algo novo hoje',
                ].map((item) => (
                  <button
                    key={item}
                    onClick={() => void handleSend(undefined, item)}
                  >
                    <Sparkles size={17} />
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="messages-container">
              {messages.map((item) => (
                <article
                  className={`message ${item.role}`}
                  key={item.id}
                >
                  <div className="message-avatar">
                    {item.role === 'assistant' ? (
                      <img src={quantumLogo} alt="Astrion" />
                    ) : (
                      <UserIcon size={18} />
                    )}
                  </div>

                  <div className="message-body">
                    <strong>
                      {item.role === 'assistant' ? 'Astrion' : 'Você'}
                    </strong>

                    <div className="message-text">
                      <ReactMarkdown>{item.content}</ReactMarkdown>

                      {generatedImages[item.id] && (
                        <div className="generated-image-container">
                          <img
                            src={generatedImages[item.id]}
                            alt="Imagem criada pelo Astrion"
                            className="generated-image"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}

              {sending && (
                <div className="typing-indicator">
                  <img
                    src={quantumLogo}
                    alt="Astrion"
                    className="typing-logo"
                  />

                  {imageMode
                    ? 'Astrion está criando sua imagem...'
                    : 'Astrion está pensando...'}
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </section>

        {/* CAMPO DE MENSAGEM */}

        <footer className="chat-footer">
          {error && <div className="chat-error">{error}</div>}

          <form className="message-form" onSubmit={handleSend}>
            <button
              type="button"
              className={`icon-button ${
                imageMode ? 'image-mode-active' : ''
              }`}
              onClick={() => setImageMode(!imageMode)}
              disabled={sending}
              title="Gerar imagem"
              aria-label="Ativar geração de imagem"
              aria-pressed={imageMode}
            >
              <ImagePlus size={20} />
            </button>

            <textarea
              ref={textareaRef}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={
                imageMode
                  ? 'Descreva a imagem que deseja criar...'
                  : 'Pergunte qualquer coisa...'
              }
              rows={1}
              disabled={sending}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  void handleSend()
                }
              }}
            />

            <button
              className="send-button"
              type="submit"
              disabled={
                !message.trim() ||
                sending ||
                (!imageMode && !selectedModel)
              }
              aria-label={imageMode ? 'Gerar imagem' : 'Enviar mensagem'}
            >
              <ArrowUp size={21} />
            </button>
          </form>

          <p className="footer-disclaimer">
            A Astrion pode cometer erros. Confira informações importantes.
          </p>
        </footer>
      </main>
    </div>
  )
}

// ==========================================
// APLICAÇÃO
// ==========================================

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = observeAuth((currentUser) => {
      setUser(currentUser)
      setLoading(false)
    })

    return unsubscribe
  }, [])

  if (loading) {
    return (
      <div className="loading-screen">
        <img
          src={quantumLogo}
          alt="Astrion"
          className="loading-logo"
        />

        <p>Carregando Astrion...</p>
      </div>
    )
  }

  return user ? <ChatApp user={user} /> : <AuthScreen />
}