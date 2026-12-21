/**
 * Composable da ORDEM DE SERVIÇO (atividade 052): o rascunho digitado (OS direta), o "Gerar OS" do
 * orçamento aprovado e o próximo código (AA0001, continuando o Soset).
 */
import type {
  SaveServiceOrderRequest,
  ServiceOrder,
  ServiceOrderPage,
} from '@/types/ServiceOrder'
import { useAuthStore } from '@/stores/auth'

interface PageOptions {
  clientId?: number | null
  /** A OS de um orçamento — é como a tela do orçamento acha a dela. */
  quoteId?: number | null
  /** Código, cliente ou nome de produto. */
  search?: string
  page?: number
  size?: number
}

export type SaveServiceOrderPayload = Omit<SaveServiceOrderRequest, 'customerId'>

export function useServiceOrders() {
  const api = useApi()
  const auth = useAuthStore()
  const customerId = () => auth.activeCompanyId ?? 0

  async function listPage(options: PageOptions = {}): Promise<ServiceOrderPage> {
    const query: Record<string, string | number> = { page: options.page ?? 0, size: options.size ?? 20 }
    if (options.clientId) query.clientId = options.clientId
    if (options.quoteId) query.quoteId = options.quoteId
    if (options.search) query.search = options.search
    return await api<ServiceOrderPage>('/service-orders/page', { query })
  }

  async function getById(id: number): Promise<ServiceOrder> {
    return await api<ServiceOrder>(`/service-orders/${id}`)
  }

  async function create(payload: SaveServiceOrderPayload): Promise<ServiceOrder> {
    return await api<ServiceOrder>('/service-orders', { method: 'POST', body: { ...payload, customerId: customerId() } })
  }

  async function update(id: number, payload: SaveServiceOrderPayload): Promise<ServiceOrder> {
    return await api<ServiceOrder>(`/service-orders/${id}`, { method: 'PUT', body: { ...payload, customerId: customerId() } })
  }

  /** Gera (ou reabre) a OS do orçamento aprovado. */
  async function createFromQuote(quoteId: number): Promise<ServiceOrder> {
    return await api<ServiceOrder>(`/service-orders/from-quote/${quoteId}`, { method: 'POST' })
  }

  async function remove(id: number): Promise<void> {
    await api(`/service-orders/${id}`, { method: 'DELETE' })
  }

  async function getNextCode(): Promise<string> {
    return (await api<{ nextCode: string }>('/service-orders/next-code')).nextCode
  }

  async function setNextCode(nextCode: string): Promise<string> {
    return (await api<{ nextCode: string }>('/service-orders/next-code', { method: 'PUT', body: { nextCode } })).nextCode
  }

  return { listPage, getById, create, update, createFromQuote, remove, getNextCode, setNextCode }
}
