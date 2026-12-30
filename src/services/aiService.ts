export interface AIRequest {
  message: string
  conversationId: string
  model: string
  history?: Array<{
    role: 'user' | 'assistant'
    content: string
  }>
}

export interface AIResponse {
  content: string
  model?: string
}

export interface ImageGenerationResponse {
  image: string
}

interface APIError {
  error?: string
  message?: string
}

interface APIResponse {
  content: string
  model?: string
}

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:3001'

// ==========================================
// ENVIAR MENSAGEM PARA A IA
// ==========================================

export async function sendToAI(
  request: AIRequest
): Promise<AIResponse> {
  try {
    const response = await fetch(`${API_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        message: request.message,
        conversationId: request.conversationId,
        model: request.model,
        history: request.history ?? [],
      }),
    })

    if (!response.ok) {
      let errorMessage = `Erro no servidor: ${response.status}`

      try {
        const errorData: unknown = await response.json()

        if (typeof errorData === 'object' && errorData !== null) {
          const error = errorData as APIError
          errorMessage =
            error.message || error.error || errorMessage
        }
      } catch {
        const errorText = await response.text()
        if (errorText) errorMessage = errorText
      }

      throw new Error(errorMessage)
    }

    const data: unknown = await response.json()

    if (
      typeof data !== 'object' ||
      data === null ||
      !('content' in data) ||
      typeof data.content !== 'string'
    ) {
      throw new Error('O servidor retornou uma resposta inválida.')
    }

    const result = data as APIResponse

    return {
      content: result.content,
      model:
        typeof result.model === 'string'
          ? result.model
          : undefined,
    }
  } catch (error) {
    if (error instanceof Error) {
      throw error
    }

    throw new Error('Não foi possível conectar ao servidor Astrion.')
  }
}

// ==========================================
// GERAR IMAGENS
// ==========================================

export async function generateImage(
  prompt: string
): Promise<ImageGenerationResponse> {
  try {
    if (!prompt.trim()) {
      throw new Error('Digite uma descrição para gerar a imagem.')
    }

    const response = await fetch(
      `${API_BASE_URL}/api/images/generate`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          prompt: prompt.trim(),
        }),
      }
    )

    if (!response.ok) {
      let errorMessage = `Erro ao gerar imagem: ${response.status}`

      try {
        const errorData: unknown = await response.json()

        if (typeof errorData === 'object' && errorData !== null) {
          const error = errorData as APIError
          errorMessage =
            error.message || error.error || errorMessage
        }
      } catch {
        // Mantém a mensagem padrão.
      }

      throw new Error(errorMessage)
    }

    const data: unknown = await response.json()

    if (
      typeof data !== 'object' ||
      data === null ||
      !('image' in data) ||
      typeof data.image !== 'string'
    ) {
      throw new Error('A API não retornou uma imagem válida.')
    }

    return {
      image: data.image,
    }
  } catch (error) {
    if (error instanceof Error) {
      throw error
    }

    throw new Error('Não foi possível conectar à geração de imagens.')
  }
}