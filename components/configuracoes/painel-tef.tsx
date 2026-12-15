'use client'

/**
 * Configura????es ??? Integra????es ??? TEF: liga o pinpad no caixa (Receber pagamento) e diz com quem
 * a tela fala ??? o simulador (homologa????o) ou o agente TEF instalado no computador do caixa.
 */
import { useEffect, useState } from 'react'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { classesCampo } from '@/components/ui/classes-campo'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import {
  CONFIGURACAO_TEF_PADRAO,
  PROVEDORES_TEF,
  normalizarConfiguracaoTef,
  validarConfiguracaoTef,
  type ConfiguracaoTef,
  type ProvedorTef,
} from '@/lib/financeiro/tef'
import { clienteHttp } from '@/services/api'

export function PainelTef({ podeAlterar }: { podeAlterar: boolean }) {
  const [config, setConfig] = useState<ConfiguracaoTef>(CONFIGURACAO_TEF_PADRAO)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null)

  useEffect(() => {
    clienteHttp
      .get<{ tef: ConfiguracaoTef }>('/configuracoes/tef')
      .then(({ data }) => setConfig(normalizarConfiguracaoTef(data.tef)))
      .catch((e) => setMensagem({ texto: extrairMensagemApi(e, 'N??o foi poss??vel carregar a configura????o do TEF.'), erro: true }))
      .finally(() => setCarregando(false))
  }, [])

  const problema = validarConfiguracaoTef(config)
  const bloqueado = carregando || !podeAlterar
  const mudar = (parte: Partial<ConfiguracaoTef>) => setConfig((c) => ({ ...c, ...parte }))

  async function salvar() {
    if (problema) {
      setMensagem({ texto: problema, erro: true })
      return
    }
    setSalvando(true)
    setMensagem(null)
    try {
      const { data } = await clienteHttp.put<{ tef: ConfiguracaoTef }>('/configuracoes/tef', config)
      setConfig(normalizarConfiguracaoTef(data.tef))
      setMensagem({ texto: 'Configura????o do TEF salva.', erro: false })
    } catch (e) {
      setMensagem({ texto: extrairMensagemApi(e, 'N??o foi poss??vel salvar a configura????o do TEF.'), erro: true })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <CardPadrao titulo="TEF (pinpad no caixa)">
      <div className="max-w-xl space-y-5">
        <p className="text-sm text-muted-foreground">
          Com o TEF ligado, o cart??o de cr??dito e de d??bito do caixa passa no pinpad: a tela manda o valor do or??amento, o cliente passa
          o cart??o e o pagamento s?? ?? gravado com a transa????o aprovada (NSU e autoriza????o ficam no pedido).
        </p>

        <fieldset className="space-y-3" disabled={bloqueado}>
          <legend className="sr-only">Configura????o do TEF</legend>
          <label htmlFor="tef-ativo" className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-3 text-sm">
            <input
              type="checkbox"
              id="tef-ativo"
              name="tef-ativo"
              className="mt-0.5 h-4 w-4"
              checked={config.ativo}
              onChange={(e) => mudar({ ativo: e.target.checked })}
            />
            <span>
              <span className="font-medium">Usar TEF no caixa</span>
              <span className="block text-muted-foreground">Desligado: o cart??o ?? passado na maquininha avulsa, como hoje.</span>
            </span>
          </label>

          <div className="space-y-1">
            <label htmlFor="tef-provedor" className="text-sm font-medium">
              Integra????o
            </label>
            <select
              id="tef-provedor"
              name="tef-provedor"
              className={classesCampo}
              value={config.provedor}
              onChange={(e) => mudar({ provedor: e.target.value as ProvedorTef })}
            >
              {PROVEDORES_TEF.map((p) => (
                <option key={p.valor} value={p.valor}>
                  {p.rotulo}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              {config.provedor === 'simulador'
                ? 'Simulador: aprova sem pinpad, para testar o fluxo. Valor terminado em 51 centavos (ex.: R$ 10,51) ?? negado.'
                : 'Agente local: o programa do TEF (SiTef, PayGo ou outro) instalado no computador do caixa, ligado ao pinpad.'}
            </p>
          </div>

          {config.provedor === 'agente_local' ? (
            <>
              <InputPadrao
                rotulo="Endere??o do agente TEF"
                id="tef-endereco-agente"
                name="tef-endereco-agente"
                placeholder="http://localhost:8686"
                value={config.enderecoAgente}
                onChange={(e) => mudar({ enderecoAgente: e.target.value })}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <InputPadrao
                  rotulo="C??digo da loja no TEF"
                  id="tef-codigo-loja"
                  name="tef-codigo-loja"
                  value={config.codigoLoja}
                  onChange={(e) => mudar({ codigoLoja: e.target.value })}
                />
                <InputPadrao
                  rotulo="Terminal (PDV)"
                  id="tef-terminal"
                  name="tef-terminal"
                  value={config.terminal}
                  onChange={(e) => mudar({ terminal: e.target.value })}
                />
              </div>
            </>
          ) : null}

          <label htmlFor="tef-contingencia" className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-3 text-sm">
            <input
              type="checkbox"
              id="tef-contingencia"
              name="tef-contingencia"
              className="mt-0.5 h-4 w-4"
              checked={config.permitirContingencia}
              onChange={(e) => mudar({ permitirContingencia: e.target.checked })}
            />
            <span>
              <span className="font-medium">Permitir conting??ncia (maquininha avulsa)</span>
              <span className="block text-muted-foreground">
                Se o TEF estiver fora do ar, o caixa marca ???Receber sem TEF??? e passa o cart??o na maquininha avulsa. A venda fica marcada como
                conting??ncia. Tamb??m vale para o pagamento dividido com cart??o, que ainda n??o passa pelo TEF.
              </span>
            </span>
          </label>
        </fieldset>

        {problema && !carregando ? (
          <p className="text-sm text-destructive" role="alert">
            {problema}
          </p>
        ) : null}
        {!podeAlterar ? <p className="text-sm text-muted-foreground">Voc?? pode ver, mas s?? quem tem ???Configura????es: editar??? altera.</p> : null}
        <div className="flex items-center gap-3">
          <BotaoPrimario type="button" name="tef-salvar" onClick={() => void salvar()} disabled={carregando || salvando || !podeAlterar}>
            {salvando ? 'Salvando???' : 'Salvar TEF'}
          </BotaoPrimario>
          {mensagem ? (
            <p role={mensagem.erro ? 'alert' : 'status'} className={mensagem.erro ? 'text-sm text-destructive' : 'text-sm text-emerald-600 dark:text-emerald-400'}>
              {mensagem.texto}
            </p>
          ) : null}
        </div>
      </div>
    </CardPadrao>
  )
}
