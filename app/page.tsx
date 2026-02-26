'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, AIAgentResponse } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  FiBookOpen,
  FiSearch,
  FiMail,
  FiSend,
  FiLoader,
  FiCheck,
  FiAlertCircle,
  FiExternalLink,
  FiCopy,
  FiX,
  FiHash,
  FiCalendar,
  FiTag,
  FiFileText,
  FiRefreshCw,
  FiChevronDown,
  FiChevronUp,
  FiInfo
} from 'react-icons/fi'

// ─── Constants ───────────────────────────────────────────────────────────────

const AGENT_ID = '69a019f04a126db304041470'

const THEME_VARS = {
  '--background': '40 30% 96%',
  '--foreground': '30 25% 18%',
  '--card': '40 35% 98%',
  '--card-foreground': '30 25% 18%',
  '--primary': '25 55% 40%',
  '--primary-foreground': '40 30% 98%',
  '--secondary': '40 25% 90%',
  '--secondary-foreground': '30 25% 22%',
  '--accent': '15 60% 45%',
  '--accent-foreground': '40 30% 98%',
  '--destructive': '0 65% 50%',
  '--muted': '40 20% 88%',
  '--muted-foreground': '30 15% 45%',
  '--border': '35 25% 82%',
  '--input': '35 20% 75%',
  '--ring': '25 55% 40%',
  '--radius': '0.5rem',
} as React.CSSProperties

const ARXIV_CATEGORIES = [
  { value: 'all', label: 'All Categories' },
  { value: 'cs.AI', label: 'cs.AI (Artificial Intelligence)' },
  { value: 'cs.CL', label: 'cs.CL (Computation & Language)' },
  { value: 'cs.CV', label: 'cs.CV (Computer Vision)' },
  { value: 'cs.LG', label: 'cs.LG (Machine Learning)' },
  { value: 'cs.NE', label: 'cs.NE (Neural & Evolutionary)' },
  { value: 'cs.RO', label: 'cs.RO (Robotics)' },
  { value: 'math.ST', label: 'math.ST (Statistics Theory)' },
  { value: 'physics', label: 'physics (Physics)' },
  { value: 'quant-ph', label: 'quant-ph (Quantum Physics)' },
  { value: 'stat.ML', label: 'stat.ML (Machine Learning - Stats)' },
]

const SUGGESTED_TOPICS = [
  'Large Language Models',
  'Quantum Computing',
  'Computer Vision',
  'Reinforcement Learning',
  'Graph Neural Networks',
  'Transformer Architectures',
]

const LOADING_STAGES = [
  { threshold: 0, text: 'Searching ArXiv for papers...' },
  { threshold: 10, text: 'Fetching paper metadata...' },
  { threshold: 30, text: 'Generating AI summaries...' },
  { threshold: 60, text: 'Compiling and sending digest...' },
]

const SAMPLE_PAPERS = [
  {
    title: 'Scaling Laws for Neural Language Models',
    authors: ['Jared Kaplan', 'Sam McCandlish', 'Tom Henighan'],
    summary: 'This paper establishes empirical scaling laws for language model performance as a function of model size, dataset size, and compute budget. The authors find smooth power-law relationships that enable predictive modeling of performance improvements.',
    abstract: 'We study empirical scaling laws for language model performance on the cross-entropy loss. The loss scales as a power-law with model size, dataset size, and the amount of compute used for training.',
    published_date: '2020-01-23',
    arxiv_url: 'https://arxiv.org/abs/2001.08361',
    categories: ['cs.LG', 'cs.AI'],
  },
  {
    title: 'Attention Is All You Need',
    authors: ['Ashish Vaswani', 'Noam Shazeer', 'Niki Parmar', 'Jakob Uszkoreit'],
    summary: 'Introduces the Transformer architecture, dispensing with recurrence and convolutions entirely. The model relies solely on attention mechanisms, achieving state-of-the-art results on machine translation with significantly less training time.',
    abstract: 'The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder.',
    published_date: '2017-06-12',
    arxiv_url: 'https://arxiv.org/abs/1706.03762',
    categories: ['cs.CL', 'cs.AI'],
  },
  {
    title: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
    authors: ['Jacob Devlin', 'Ming-Wei Chang', 'Kenton Lee'],
    summary: 'BERT introduces a new language representation model that is designed to pre-train deep bidirectional representations from unlabeled text. The pre-trained model can be fine-tuned with just one additional output layer to create state-of-the-art models.',
    abstract: 'We introduce a new language representation model called BERT, which stands for Bidirectional Encoder Representations from Transformers.',
    published_date: '2018-10-11',
    arxiv_url: 'https://arxiv.org/abs/1810.04805',
    categories: ['cs.CL'],
  },
]

// ─── Types ───────────────────────────────────────────────────────────────────

interface Paper {
  title: string
  authors: string[]
  summary: string
  abstract: string
  published_date: string
  arxiv_url: string
  categories: string[]
}

interface DigestData {
  topic: string
  category: string
  total_papers: number
  papers: Paper[]
}

interface EmailStatus {
  sent: boolean
  recipient: string
  message: string
}

interface DigestResponse {
  digest: DigestData
  email_status: EmailStatus
  status: string
  message: string
}

interface FormData {
  keywords: string
  category: string
  paperCount: number
  email: string
}

interface FormErrors {
  keywords: string
  email: string
  paperCount: string
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function parseAgentResponse(result: AIAgentResponse): DigestResponse | null {
  if (!result.success) return null

  let data = result?.response?.result

  if (typeof data === 'string') {
    data = parseLLMJson(data)
  }

  if (data && typeof data === 'object') {
    if (data.response && typeof data.response === 'object') {
      data = data.response
    }
    if (data.result && typeof data.result === 'object') {
      data = data.result
    }
  }

  if (data && data.digest && Array.isArray(data?.digest?.papers)) {
    return data as DigestResponse
  }

  const parsed = parseLLMJson(result.response)
  if (parsed && parsed?.digest && Array.isArray(parsed?.digest?.papers)) {
    return parsed as DigestResponse
  }

  if (result.raw_response) {
    const rawParsed = parseLLMJson(result.raw_response)
    if (rawParsed && rawParsed?.digest) {
      return rawParsed as DigestResponse
    }
  }

  return null
}

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

// ─── Sub-Components ──────────────────────────────────────────────────────────

function LoadingOverlay({ elapsedSeconds }: { elapsedSeconds: number }) {
  const stageText = LOADING_STAGES.reduce((acc, stage) => {
    if (elapsedSeconds >= stage.threshold) return stage.text
    return acc
  }, LOADING_STAGES[0].text)

  return (
    <Card className="border-dashed border-2 border-border">
      <CardContent className="flex flex-col items-center justify-center py-12 gap-4">
        <div className="relative">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <FiLoader className="w-8 h-8 text-primary animate-spin" />
          </div>
        </div>
        <div className="text-center space-y-2">
          <p className="text-base font-medium text-foreground">{stageText}</p>
          <p className="text-sm text-muted-foreground">
            This may take a minute or two. Please wait...
          </p>
        </div>
        <div className="flex gap-1.5 mt-2">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2 h-2 rounded-full bg-primary/60 animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function StatusBanner({
  emailStatus,
  status,
  message,
}: {
  emailStatus: EmailStatus | null
  status: string
  message: string
}) {
  const isSuccess = status === 'success' || emailStatus?.sent === true

  return (
    <div
      className={`flex items-start gap-3 p-4 rounded-lg border ${isSuccess ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}
    >
      {isSuccess ? (
        <FiCheck className="w-5 h-5 mt-0.5 flex-shrink-0" />
      ) : (
        <FiAlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
      )}
      <div className="min-w-0">
        <p className="font-medium text-sm">
          {isSuccess
            ? `Digest sent to ${emailStatus?.recipient ?? 'recipient'}`
            : 'Something went wrong'}
        </p>
        <p className="text-xs mt-0.5 opacity-80">
          {emailStatus?.message ?? message ?? ''}
        </p>
      </div>
    </div>
  )
}

function PaperCard({ paper, index }: { paper: Paper; index: number }) {
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopyLink = useCallback(async () => {
    const url = paper?.arxiv_url
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
    }
  }, [paper?.arxiv_url])

  const authors = Array.isArray(paper?.authors) ? paper.authors : []
  const categories = Array.isArray(paper?.categories) ? paper.categories : []

  return (
    <Card className="bg-card border-border hover:shadow-md transition-shadow duration-200">
      <CardHeader className="pb-3">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
            <span className="text-sm font-semibold text-primary">{index + 1}</span>
          </div>
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base font-serif font-semibold leading-snug text-card-foreground">
              {paper?.title ?? 'Untitled Paper'}
            </CardTitle>
            {authors.length > 0 && (
              <CardDescription className="mt-1.5 text-xs text-muted-foreground">
                {authors.join(', ')}
              </CardDescription>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        {paper?.summary && (
          <div className="text-sm text-foreground/90 leading-relaxed">
            {renderMarkdown(paper.summary)}
          </div>
        )}

        {expanded && paper?.abstract && (
          <div className="pt-2 border-t border-border/60">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">
              Abstract
            </p>
            <div className="text-sm text-foreground/80 leading-relaxed">
              {renderMarkdown(paper.abstract)}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {paper?.published_date && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <FiCalendar className="w-3.5 h-3.5" />
              <span>{paper.published_date}</span>
            </div>
          )}
          {categories.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap">
              <FiTag className="w-3.5 h-3.5 text-muted-foreground" />
              {categories.map((cat, idx) => (
                <Badge
                  key={idx}
                  variant="secondary"
                  className="text-xs px-1.5 py-0 font-mono"
                >
                  {cat}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </CardContent>
      <CardFooter className="pt-0 flex items-center gap-2 flex-wrap">
        <Button
          variant="outline"
          size="sm"
          className="text-xs gap-1.5"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <FiChevronUp className="w-3.5 h-3.5" /> : <FiChevronDown className="w-3.5 h-3.5" />}
          {expanded ? 'Less' : 'Abstract'}
        </Button>
        {paper?.arxiv_url && (
          <Button
            variant="outline"
            size="sm"
            className="text-xs gap-1.5"
            asChild
          >
            <a href={paper.arxiv_url} target="_blank" rel="noopener noreferrer">
              <FiExternalLink className="w-3.5 h-3.5" />
              ArXiv
            </a>
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="text-xs gap-1.5"
          onClick={handleCopyLink}
        >
          {copied ? (
            <>
              <FiCheck className="w-3.5 h-3.5 text-green-600" />
              <span className="text-green-600">Copied</span>
            </>
          ) : (
            <>
              <FiCopy className="w-3.5 h-3.5" />
              Copy Link
            </>
          )}
        </Button>
      </CardFooter>
    </Card>
  )
}

function AgentStatusSection({ activeAgentId, loading }: { activeAgentId: string | null; loading: boolean }) {
  const agents = [
    { id: AGENT_ID, name: 'Research Digest Coordinator', purpose: 'Orchestrates search and email delivery' },
    { id: '69a019dbd3c3061698671878', name: 'ArXiv Fetch Agent', purpose: 'Searches ArXiv for papers' },
    { id: '69a019dcd43403a91b3328b5', name: 'Email Delivery Agent', purpose: 'Sends digest via Gmail' },
  ]

  return (
    <Card className="bg-card border-border">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2 text-card-foreground">
          <FiInfo className="w-4 h-4 text-muted-foreground" />
          Agent Status
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="space-y-2">
          {agents.map((agent) => {
            const isActive = loading && (activeAgentId === agent.id || activeAgentId === AGENT_ID)
            return (
              <div key={agent.id} className="flex items-center gap-2 text-xs">
                <div
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${isActive ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`}
                />
                <span className="font-medium text-foreground">{agent.name}</span>
                <span className="text-muted-foreground hidden sm:inline">
                  - {agent.purpose}
                </span>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// ─── ErrorBoundary ───────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Page() {
  // Form state
  const [formData, setFormData] = useState<FormData>({
    keywords: '',
    category: 'all',
    paperCount: 10,
    email: '',
  })
  const [formErrors, setFormErrors] = useState<FormErrors>({
    keywords: '',
    email: '',
    paperCount: '',
  })

  // UI state
  const [loading, setLoading] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [showSampleData, setShowSampleData] = useState(false)

  // Result state
  const [digestResult, setDigestResult] = useState<DigestResponse | null>(null)
  const [errorMessage, setErrorMessage] = useState<string>('')

  // Timers
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  // Loading timer
  useEffect(() => {
    if (loading) {
      setElapsedSeconds(0)
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1)
      }, 1000)
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [loading])

  const validateForm = useCallback((): boolean => {
    const errors: FormErrors = { keywords: '', email: '', paperCount: '' }
    let isValid = true

    if (!formData.keywords || formData.keywords.trim().length < 2) {
      errors.keywords = 'Please enter at least 2 characters for your research topic.'
      isValid = false
    }

    if (!formData.email || !validateEmail(formData.email)) {
      errors.email = 'Please enter a valid email address.'
      isValid = false
    }

    if (formData.paperCount < 1 || formData.paperCount > 25) {
      errors.paperCount = 'Paper count must be between 1 and 25.'
      isValid = false
    }

    setFormErrors(errors)
    return isValid
  }, [formData])

  const handleSubmit = useCallback(async () => {
    if (!validateForm()) return

    setLoading(true)
    setDigestResult(null)
    setErrorMessage('')
    setActiveAgentId(AGENT_ID)

    const categoryLabel =
      formData.category === 'all' ? 'all categories' : formData.category

    const message = `Search ArXiv for the latest papers on "${formData.keywords}" in category "${categoryLabel}". Fetch ${formData.paperCount} papers. Generate concise summaries for each paper. Then send the compiled digest to ${formData.email}.`

    try {
      const result = await callAIAgent(message, AGENT_ID)

      if (result.success) {
        const parsed = parseAgentResponse(result)
        if (parsed) {
          setDigestResult(parsed)
        } else {
          // Try to extract a human-readable message even if parsing failed
          const fallbackMsg =
            result?.response?.message ??
            result?.response?.result?.message ??
            ''
          if (typeof fallbackMsg === 'string' && fallbackMsg.length > 0) {
            setErrorMessage(fallbackMsg)
          } else {
            setErrorMessage(
              'Could not parse agent response. The digest may still have been sent to your email.'
            )
          }
        }
      } else {
        setErrorMessage(
          result?.error ?? result?.response?.message ?? 'Agent request failed. Please try again.'
        )
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'An unexpected error occurred.'
      )
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }, [formData, validateForm])

  const handleClear = useCallback(() => {
    setFormData({ keywords: '', category: 'all', paperCount: 10, email: '' })
    setFormErrors({ keywords: '', email: '', paperCount: '' })
    setDigestResult(null)
    setErrorMessage('')
  }, [])

  const handleTopicClick = useCallback((topic: string) => {
    setFormData((prev) => ({ ...prev, keywords: topic }))
    setFormErrors((prev) => ({ ...prev, keywords: '' }))
  }, [])

  // Determine what papers to show
  const displayPapers: Paper[] = showSampleData
    ? SAMPLE_PAPERS
    : Array.isArray(digestResult?.digest?.papers)
      ? digestResult.digest.papers
      : []

  const displayDigest = showSampleData
    ? {
        topic: 'Large Language Models',
        category: 'cs.AI',
        total_papers: 3,
        papers: SAMPLE_PAPERS,
      }
    : digestResult?.digest ?? null

  const displayEmailStatus = showSampleData
    ? { sent: true, recipient: 'researcher@example.com', message: 'Digest sent successfully' }
    : digestResult?.email_status ?? null

  const displayStatus = showSampleData ? 'success' : (digestResult?.status ?? '')
  const displayMessage = showSampleData
    ? 'Generated digest with 3 papers and sent to researcher@example.com'
    : (digestResult?.message ?? '')

  const hasResults = showSampleData || digestResult !== null

  return (
    <ErrorBoundary>
      <div style={THEME_VARS} className="min-h-screen bg-background text-foreground">
        <div className="max-w-[720px] mx-auto px-4 py-8 sm:py-12 space-y-8">

          {/* ── Header ───────────────────────────────────────────── */}
          <header className="text-center space-y-3">
            <div className="flex items-center justify-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FiBookOpen className="w-5 h-5 text-primary" />
              </div>
              <h1 className="text-3xl sm:text-4xl font-serif font-bold text-foreground tracking-tight">
                ArXiv Research Digest
              </h1>
            </div>
            <p className="text-muted-foreground text-sm sm:text-base max-w-md mx-auto leading-relaxed">
              AI-powered research paper summaries delivered to your inbox
            </p>
          </header>

          {/* ── Sample Data Toggle ───────────────────────────────── */}
          <div className="flex items-center justify-end gap-2">
            <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">
              Sample Data
            </Label>
            <Switch
              id="sample-toggle"
              checked={showSampleData}
              onCheckedChange={setShowSampleData}
            />
          </div>

          {/* ── Form Section ─────────────────────────────────────── */}
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle className="text-lg font-serif flex items-center gap-2 text-card-foreground">
                <FiSearch className="w-5 h-5 text-primary" />
                Configure Your Digest
              </CardTitle>
              <CardDescription>
                Enter your research topic and we will fetch the latest papers from ArXiv.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Keywords Input */}
              <div className="space-y-1.5">
                <Label htmlFor="keywords" className="text-sm font-medium flex items-center gap-1.5">
                  <FiSearch className="w-3.5 h-3.5 text-muted-foreground" />
                  Research Topic
                  <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="keywords"
                  placeholder="e.g., large language models, quantum computing"
                  value={formData.keywords}
                  onChange={(e) => {
                    setFormData((prev) => ({ ...prev, keywords: e.target.value }))
                    if (formErrors.keywords) setFormErrors((prev) => ({ ...prev, keywords: '' }))
                  }}
                  disabled={loading}
                  className="bg-background"
                />
                {formErrors.keywords && (
                  <p className="text-xs text-destructive flex items-center gap-1">
                    <FiAlertCircle className="w-3 h-3" />
                    {formErrors.keywords}
                  </p>
                )}
              </div>

              {/* Category Select */}
              <div className="space-y-1.5">
                <Label htmlFor="category" className="text-sm font-medium flex items-center gap-1.5">
                  <FiTag className="w-3.5 h-3.5 text-muted-foreground" />
                  ArXiv Category
                </Label>
                <Select
                  value={formData.category}
                  onValueChange={(val) => setFormData((prev) => ({ ...prev, category: val }))}
                  disabled={loading}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {ARXIV_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Paper Count & Email - side by side on larger screens */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="paperCount" className="text-sm font-medium flex items-center gap-1.5">
                    <FiHash className="w-3.5 h-3.5 text-muted-foreground" />
                    Number of Papers
                  </Label>
                  <Input
                    id="paperCount"
                    type="number"
                    min={1}
                    max={25}
                    value={formData.paperCount}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10)
                      setFormData((prev) => ({ ...prev, paperCount: isNaN(val) ? 1 : val }))
                      if (formErrors.paperCount) setFormErrors((prev) => ({ ...prev, paperCount: '' }))
                    }}
                    disabled={loading}
                    className="bg-background"
                  />
                  {formErrors.paperCount && (
                    <p className="text-xs text-destructive flex items-center gap-1">
                      <FiAlertCircle className="w-3 h-3" />
                      {formErrors.paperCount}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="email" className="text-sm font-medium flex items-center gap-1.5">
                    <FiMail className="w-3.5 h-3.5 text-muted-foreground" />
                    Email Address
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={formData.email}
                    onChange={(e) => {
                      setFormData((prev) => ({ ...prev, email: e.target.value }))
                      if (formErrors.email) setFormErrors((prev) => ({ ...prev, email: '' }))
                    }}
                    disabled={loading}
                    className="bg-background"
                  />
                  {formErrors.email && (
                    <p className="text-xs text-destructive flex items-center gap-1">
                      <FiAlertCircle className="w-3 h-3" />
                      {formErrors.email}
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
            <CardFooter className="flex flex-col sm:flex-row gap-3 pt-2">
              <Button
                onClick={handleSubmit}
                disabled={loading}
                className="w-full sm:flex-1 gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                {loading ? (
                  <>
                    <FiLoader className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <FiSend className="w-4 h-4" />
                    Generate & Send Digest
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={handleClear}
                disabled={loading}
                className="w-full sm:w-auto gap-2"
              >
                <FiX className="w-4 h-4" />
                Clear
              </Button>
            </CardFooter>
          </Card>

          {/* ── Suggested Topics (empty state) ───────────────────── */}
          {!hasResults && !loading && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground text-center">
                Not sure where to start? Try one of these topics:
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTED_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    onClick={() => handleTopicClick(topic)}
                    className="px-3 py-1.5 text-sm rounded-full border border-border bg-secondary text-secondary-foreground hover:bg-primary/10 hover:border-primary/30 transition-colors duration-200 cursor-pointer"
                  >
                    {topic}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Loading State ────────────────────────────────────── */}
          {loading && <LoadingOverlay elapsedSeconds={elapsedSeconds} />}

          {/* ── Error State ──────────────────────────────────────── */}
          {!loading && errorMessage && (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-4 rounded-lg border bg-red-50 border-red-200 text-red-800">
                <FiAlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="font-medium text-sm">Request Failed</p>
                  <p className="text-xs mt-0.5 opacity-80">{errorMessage}</p>
                </div>
              </div>
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSubmit}
                  className="gap-2"
                >
                  <FiRefreshCw className="w-4 h-4" />
                  Retry
                </Button>
              </div>
            </div>
          )}

          {/* ── Results Section ───────────────────────────────────── */}
          {!loading && hasResults && (
            <div className="space-y-6">

              {/* Status Banner */}
              {(displayStatus || displayEmailStatus) && (
                <StatusBanner
                  emailStatus={displayEmailStatus}
                  status={displayStatus}
                  message={displayMessage}
                />
              )}

              {/* Digest Overview Card */}
              {displayDigest && (
                <Card className="bg-card border-border">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-serif flex items-center gap-2 text-card-foreground">
                      <FiFileText className="w-4 h-4 text-primary" />
                      Digest Overview
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Topic</p>
                        <p className="text-sm font-medium text-foreground">
                          {displayDigest?.topic ?? 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Category</p>
                        <p className="text-sm font-medium text-foreground">
                          {displayDigest?.category ?? 'All'}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Papers Found</p>
                        <p className="text-sm font-medium text-foreground">
                          {displayDigest?.total_papers ?? displayPapers.length}
                        </p>
                      </div>
                    </div>
                    {displayEmailStatus?.sent && (
                      <div className="mt-3 pt-3 border-t border-border/60">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <FiMail className="w-3.5 h-3.5" />
                          <span>
                            Sent to{' '}
                            <span className="font-medium text-foreground">
                              {displayEmailStatus?.recipient ?? ''}
                            </span>
                          </span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Paper Cards */}
              {displayPapers.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-serif font-semibold text-foreground flex items-center gap-2">
                      <FiFileText className="w-4 h-4 text-primary" />
                      Papers
                    </h2>
                    <Badge variant="secondary" className="text-xs">
                      {displayPapers.length} {displayPapers.length === 1 ? 'paper' : 'papers'}
                    </Badge>
                  </div>

                  <ScrollArea className="max-h-[800px]">
                    <div className="space-y-4 pr-2">
                      {displayPapers.map((paper, idx) => (
                        <PaperCard key={`${paper?.arxiv_url ?? idx}-${idx}`} paper={paper} index={idx} />
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              )}

              {/* Human-readable message from agent */}
              {displayMessage && !showSampleData && (
                <Card className="bg-secondary/30 border-border">
                  <CardContent className="py-3 px-4">
                    <div className="text-sm text-foreground/80 leading-relaxed">
                      {renderMarkdown(displayMessage)}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          <Separator className="bg-border/60" />

          {/* ── Agent Status ──────────────────────────────────────── */}
          <AgentStatusSection activeAgentId={activeAgentId} loading={loading} />

          {/* Footer */}
          <footer className="text-center pb-4">
            <p className="text-xs text-muted-foreground">
              Powered by Lyzr AI Agent Platform
            </p>
          </footer>
        </div>
      </div>
    </ErrorBoundary>
  )
}
