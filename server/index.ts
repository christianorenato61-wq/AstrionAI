import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'

dotenv.config()

const app = express()
const PORT = Number(process.env.PORT) || 3001

const API_URL = process.env.FREELLM_API_URL
const API_KEY = process.env.FREELLM_API_KEY

app.use(cors({
  origin: [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ],
  credentials: true,
}))

app.use(express.json({ limit: '10mb' }))

// ==========================================
// CONFIGURAÇÃO DA FREE LLM API
// ==========================================

function getApiHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${API_KEY}`,
  }
}

function getApiBaseUrl() {
  return (API_URL || '').replace(/\/+$/, '')
}

// ==========================================
// VERIFICAR CONFIGURAÇÃO
// ==========================================

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'online',
    service: 'Astrion Backend',
    provider: 'FreeLLMAPI',
  })
})

// ==========================================
// LISTAR MODELOS DISPONÍVEIS
// ==========================================

app.get('/api/models', async (_req, res) => {
  try {
    if (!API_URL || !API_KEY) {
      return res.status(500).json({
        error: 'FreeLLMAPI não configurada no arquivo .env.',
      })
    }

    const response = await fetch(
      `${getApiBaseUrl()}/models`,
      {
        method: 'GET',
        headers: getApiHeaders(),
        signal: AbortSignal.timeout(30000),
      }
    )

    if (!response.ok) {
      const details = await response.text()

      console.error('Erro ao carregar modelos:', details)

      return res.status(502).json({
        error: 'Não foi possível carregar os modelos da FreeLLMAPI.',
      })
    }

    const data = await response.json() as {
      data?: Array<{
        id?: string
        name?: string
      }>
    }

    const models = (data.data || [])
      .filter((item) => typeof item.id === 'string')
      .map((item) => ({
        id: item.id!,
        name: item.name || item.id!,
      }))

    return res.json({ models })

  } catch (error) {
    console.error('Erro na lista de modelos:', error)

    return res.status(500).json({
      error: 'Erro ao conectar com a FreeLLMAPI.',
    })
  }
})

// ==========================================
// ENVIAR MENSAGEM PARA A IA
// ==========================================

app.post('/api/chat', async (req, res) => {
  try {
    if (!API_URL || !API_KEY) {
      return res.status(500).json({
        error: 'FreeLLMAPI não configurada.',
      })
    }

    const { message, model, history } = req.body

    if (
      typeof message !== 'string' ||
      !message.trim()
    ) {
      return res.status(400).json({
        error: 'Digite uma mensagem válida.',
      })
    }

    if (
      typeof model !== 'string' ||
      !model.trim()
    ) {
      return res.status(400).json({
        error: 'Selecione um modelo de IA.',
      })
    }

    const messages: Array<{
      role: 'system' | 'user' | 'assistant'
      content: string
    }> = [
      {
        role: 'system',
        content:
          'Você é o Astrion, um assistente de inteligência artificial útil, inteligente e amigável. Responda em português quando o usuário escrever em português.',
      },
    ]

    if (Array.isArray(history)) {
      for (const item of history) {
        if (
          item &&
          (item.role === 'user' || item.role === 'assistant') &&
          typeof item.content === 'string'
        ) {
          messages.push({
            role: item.role,
            content: item.content,
          })
        }
      }
    }

    messages.push({
      role: 'user',
      content: message.trim(),
    })

    const response = await fetch(
      `${getApiBaseUrl()}/chat/completions`,
      {
        method: 'POST',
        headers: getApiHeaders(),
        body: JSON.stringify({
          model: model.trim(),
          messages,
          temperature: 0.7,
        }),
        signal: AbortSignal.timeout(120000),
      }
    )

    if (!response.ok) {
      const details = await response.text()

      console.error(
        'Erro FreeLLMAPI:',
        response.status,
        details
      )

      return res.status(502).json({
        error: `A FreeLLMAPI retornou o erro ${response.status}.`,
      })
    }

    const data = await response.json() as {
      choices?: Array<{
        message?: {
          content?: string
        }
      }>
    }

    const content = data.choices?.[0]?.message?.content

    if (typeof content !== 'string') {
      return res.status(502).json({
        error: 'A IA retornou uma resposta inválida.',
      })
    }

    return res.json({
      content,
      model: model.trim(),
    })

  } catch (error) {
    console.error('Erro no Astrion Backend:', error)

    return res.status(500).json({
      error: 'Não foi possível conectar à inteligência artificial.',
    })
  }
})

// ==========================================
// GERAR IMAGENS
// ==========================================

app.post('/api/images/generate', async (req, res) => {
  try {
    if (!API_URL || !API_KEY) {
      return res.status(500).json({
        error: 'FreeLLMAPI não configurada.',
      })
    }

    const { prompt } = req.body

    if (
      typeof prompt !== 'string' ||
      !prompt.trim()
    ) {
      return res.status(400).json({
        error: 'Descreva a imagem que deseja criar.',
      })
    }

    const response = await fetch(
      `${getApiBaseUrl()}/images/generations`,
      {
        method: 'POST',
        headers: getApiHeaders(),
        body: JSON.stringify({
          prompt: prompt.trim(),
          n: 1,
          size: '512x512',
        }),
        signal: AbortSignal.timeout(120000),
      }
    )

    if (!response.ok) {
      const details = await response.text()

      console.error(
        'Erro ao gerar imagem:',
        response.status,
        details
      )

      return res.status(502).json({
        error: `Falha na geração de imagem (${response.status}).`,
      })
    }

    const data = await response.json() as {
      data?: Array<{
        b64_json?: string
        url?: string
      }>
    }

    const generatedImage = data.data?.[0]

    if (generatedImage?.b64_json) {
      return res.json({
        image: `data:image/jpeg;base64,${generatedImage.b64_json}`,
      })
    }

    if (generatedImage?.url) {
      return res.json({
        image: generatedImage.url,
      })
    }

    return res.status(502).json({
      error: 'A API não retornou uma imagem válida.',
    })

  } catch (error) {
    console.error('Erro na geração de imagem:', error)

    return res.status(500).json({
      error: 'Não foi possível conectar à geração de imagens.',
    })
  }
})

// ==========================================
// ROTA NÃO ENCONTRADA
// ==========================================

app.use((_req, res) => {
  res.status(404).json({
    error: 'Rota não encontrada.',
  })
})

// ==========================================
// INICIAR SERVIDOR
// ==========================================

app.listen(PORT, () => {
  console.log('')
  console.log('================================')
  console.log('          ASTRION')
  console.log('       ASTRION BACKEND')
  console.log('================================')
  console.log(`Servidor: http://localhost:${PORT}`)
  console.log(`API: ${API_URL || 'Não configurada'}`)
  console.log('Modelos: Dinâmicos')
  console.log('Imagens: Disponível')
  console.log('Status: ONLINE')
  console.log('================================')
  console.log('')
})