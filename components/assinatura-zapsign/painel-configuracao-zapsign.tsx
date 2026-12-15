'use client'

import { useCallback, useEffect, useState } from 'react'
import { clienteHttp } from '@/services/api'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import { CardPadrao } from '@/components/ui/card-padrao'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { Button } from '@/components/ui/button'
import { InputPadrao } from '@/components/ui/input-padrao'
import { Label } from '@/components/ui/label'
import { classesCampoLista } from '@/components/ui/classes-campo'

type ConfigZapsign = {
  configurado: boolean
  sandbox: boolean
  apiTokenMascarado: string | null
  webhookSecret: string | null
  fonte: string
}

type ResultadoTeste = {
  sucesso: boolean
  mensagem: string
  ambiente?: string
  totalDocumentos?: number
} | null

const extrairMensagem = extrairMensagemApi

export function PainelConfiguracaoZapsign() {
  const [config, setConfig] = useState<ConfigZapsign | null>(null)
  const [carregando, setCarregando] = useState(true)

  const [apiToken, setApiToken] = useState('')
  const [sandbox, setSandbox] = useState(true)
  const [webhookSecret, setWebhookSecret] = useState('')
  const [mostrarToken, setMostrarToken] = useState(false)

  const [salvando, setSalvando] = useState(false)
  const [testando, setTestando] = useState(false)

  const [mensagemSalvo, setMensagemSalvo] = useState('')
  const [erroSalvo, setErroSalvo] = useState('')
  const [resultadoTeste, setResultadoTeste] = useState<ResultadoTeste>(null)

  const carregarConfig = useCallback(async () => {
    setCarregando(true)
    try {
      const { data } = await clienteHttp.get<{ config: ConfigZapsign }>('/zapsign/config')
      setConfig(data.config)
      setSandbox(data.config.sandbox)
      setWebhookSecret(data.config.webhookSecret ?? '')
    } catch (err) {
      setErroSalvo(extrairMensagem(err, 'N??o foi poss??vel carregar a configura????o.'))
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    carregarConfig()
  }, [carregarConfig])

  async function salvar() {
    if (!apiToken && !config?.configurado) {
      setErroSalvo('Informe o API token antes de salvar.')
      return
    }

    setSalvando(true)
    setErroSalvo('')
    setMensagemSalvo('')
    setResultadoTeste(null)

    try {
      // Sem token novo, o servidor mant??m o que j?? est?? salvo (d?? para trocar s?? o ambiente).
      const corpo: Record<string, unknown> = { sandbox, webhookSecret }
      if (apiToken) corpo.apiToken = apiToken.trim()

      await clienteHttp.post('/zapsign/config', corpo)
      setMensagemSalvo(
        `Configura????o salva. Ambiente: ${sandbox ? 'sandbox (testes, sem validade jur??dica)' : 'produ????o'}. Clique em ???Testar conex??o??? para conferir o token.`
      )
      setApiToken('')
      await carregarConfig()
    } catch (err) {
      setErroSalvo(extrairMensagem(err, 'Erro ao salvar configura????o.'))
    } finally {
      setSalvando(false)
    }
  }

  async function testar() {
    setTestando(true)
    setResultadoTeste(null)
    setErroSalvo('')

    try {
      const { data } = await clienteHttp.post<ResultadoTeste>('/zapsign/testar-conexao')
      setResultadoTeste(data)
    } catch (err) {
      const mensagem = extrairMensagem(err, 'Erro ao testar conex??o.')
      setResultadoTeste({ sucesso: false, mensagem })
    } finally {
      setTestando(false)
    }
  }

  if (carregando) {
    return <p className="text-sm text-muted-foreground">Carregando configura????o...</p>
  }

  const temConfigSalva = config?.configurado && config.fonte === 'banco'
  const temConfigEnv = config?.fonte === 'env'

  return (
    <div className="space-y-4">
      {temConfigEnv && (
        <p className="rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
          API key carregada da vari??vel de ambiente <code>ZAPSIGN_API_TOKEN</code>. Para
          gerenciar pelo painel, salve uma nova configura????o abaixo.
        </p>
      )}

      {mensagemSalvo && (
        <p role="status" className="rounded-md border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-300">
          {mensagemSalvo}
        </p>
      )}
      {erroSalvo && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erroSalvo}
        </p>
      )}

      <div
        role="status"
        className={`rounded-md border px-4 py-3 text-sm ${config?.configurado ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-amber-500/50 bg-amber-500/5'}`}
      >
        {config?.configurado ? (
          <>
            <p className="font-medium">
              ZapSign configurada ?? {config.sandbox ? 'ambiente de testes (sandbox)' : 'produ????o'} ?? token {config.apiTokenMascarado}
            </p>
            <p className="text-xs text-muted-foreground">
              Os contratos de trabalho s??o gerados aqui ao aprovar em Aprova????es pendentes.
              {config.sandbox ? ' No sandbox os documentos n??o t??m validade jur??dica.' : ''}
            </p>
          </>
        ) : (
          <>
            <p className="font-medium">ZapSign ainda n??o configurada</p>
            <p className="text-xs text-muted-foreground">
              Cole o API token abaixo e clique em ???Salvar configura????o???. Sem ele, os contratos de trabalho n??o s??o gerados ao aprovar a contrata????o.
            </p>
          </>
        )}
      </div>

      <CardPadrao
        titulo="Credenciais ZapSign"
        descricao="Configure a API key da sua conta ZapSign. O token n??o ?? exibido ap??s salvar."
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="api-token">
              API Token{temConfigSalva ? ' (salvo ??? insira novo para alterar)' : ''}
            </Label>
            <div className="flex gap-2">
              <input
                id="api-token"
                name="zapsign-api-token"
                type={mostrarToken ? 'text' : 'password'}
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                placeholder={
                  temConfigSalva
                    ? config.apiTokenMascarado ?? 'Token salvo'
                    : 'Cole sua API key aqui'
                }
                className={classesCampoLista}
                autoComplete="off"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                name="mostrar-token-zapsign"
                aria-label={mostrarToken ? 'Ocultar o token' : 'Mostrar o token'}
                onClick={() => setMostrarToken((v) => !v)}
                className="shrink-0"
              >
                {mostrarToken ? 'Ocultar' : 'Mostrar'}
              </Button>
            </div>
          </div>

          <InputPadrao
            rotulo="Webhook Secret (opcional)"
            name="zapsign-webhook-secret"
            type="password"
            value={webhookSecret}
            onChange={(e) => setWebhookSecret(e.target.value)}
            placeholder="Chave secreta para validar webhooks"
          />

          <div className="flex items-center gap-3">
            <input
              id="sandbox"
              name="zapsign-sandbox"
              type="checkbox"
              checked={sandbox}
              onChange={(e) => setSandbox(e.target.checked)}
              className="size-4 rounded border-input"
            />
            <Label htmlFor="sandbox" className="cursor-pointer">
              Usar ambiente de testes (sandbox)
              <span className="ml-1 text-xs text-muted-foreground">
                ??? desmarque para produ????o
              </span>
            </Label>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <BotaoPrimario
              type="button"
              name="salvar-zapsign"
              onClick={salvar}
              disabled={salvando || testando}
            >
              {salvando ? 'Salvando...' : 'Salvar configura????o'}
            </BotaoPrimario>

            <Button
              type="button"
              variant="outline"
              name="testar-zapsign"
              onClick={testar}
              disabled={testando || salvando || !config?.configurado}
              title={!config?.configurado ? 'Salve uma configura????o antes de testar' : undefined}
            >
              {testando ? 'Testando...' : 'Testar conex??o'}
            </Button>
          </div>
        </div>
      </CardPadrao>

      {resultadoTeste && (
        <div
          className={`rounded-md px-4 py-3 text-sm ${
            resultadoTeste.sucesso
              ? 'border border-emerald-500/40 bg-emerald-500/5 text-emerald-800 dark:text-emerald-300'
              : 'bg-destructive/10 text-destructive'
          }`}
        >
          <p className="font-medium">
            {resultadoTeste.sucesso ? '??? Conex??o bem-sucedida' : '??? Falha na conex??o'}
          </p>
          <p>{resultadoTeste.mensagem}</p>
          {resultadoTeste.sucesso && resultadoTeste.totalDocumentos !== undefined && (
            <p className="text-xs opacity-70">
              Ambiente: {resultadoTeste.ambiente} ?? {resultadoTeste.totalDocumentos} documento(s) na conta
            </p>
          )}
        </div>
      )}

      <CardPadrao titulo="Como obter sua API key" descricao="">
        <ol className="space-y-1 text-sm text-muted-foreground list-decimal list-inside">
          <li>
            Acesse{' '}
            <a
              href="https://app.zapsign.com.br/conta/integracoes"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4"
            >
              app.zapsign.com.br ??? Integra????es
            </a>
          </li>
          <li>Copie o <strong>API Token</strong> exibido na p??gina</li>
          <li>
            Para testes, mantenha <strong>Sandbox</strong> marcado e use o token da sua conta de <strong>sandbox</strong> da ZapSign (?? outro token, de outra
            conta; o de produ????o n??o funciona no sandbox, e vice-versa)
          </li>
          <li>
            Para produ????o, desmarque Sandbox ??? a conta precisa de um{' '}
            <a
              href="https://app.zapsign.com.br/conta/configuracoes?tab=plans"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4"
            >
              plano API ativo
            </a>
          </li>
        </ol>
      </CardPadrao>
    </div>
  )
}
