'use client'

/**
 * Configura????es ??? Vendas ??? Par??metros de vendas.
 * - Cliente: permitir ou n??o vender para cliente sem cadastro (cliente digitado no or??amento)
 *   e para pessoa f??sica (se n??o, n??o se cadastra nem se vende para CPF).
 * - Or??amento: quantidade de dias para validade (gravada na parametriza????o de custos).
 * - Entrega: quantidade de dias m??ximo para agendar a entrega no or??amento (tipo "Entregar").
 * - Retirada: quantidade de dias para o cliente retirar a mercadoria (pedido "A retirar").
 */
import { useEffect, useState } from 'react'
import { BotaoPrimario } from '@/components/ui/botao-primario'
import { CardPadrao } from '@/components/ui/card-padrao'
import { InputPadrao } from '@/components/ui/input-padrao'
import { extrairMensagemApi } from '@/lib/extrair-mensagem-api'
import {
  HORAS_ESPERA_PAGAMENTO_MAXIMO,
  OPCOES_ACAO_RETIRADA_VENCIDA,
  PARAMETROS_VENDAS_PADRAO,
  normalizarParametrosVendas,
  validarParametrosVendas,
  type AcaoRetiradaVencida,
  type ParametrosVendas,
} from '@/lib/entrega-agendada'
import { REGRAS_PAGAMENTO_PADRAO } from '@/lib/financeiro/regras-pagamento'
import { clienteHttp } from '@/services/api'

const CLASSES_SECAO = 'space-y-4 rounded-lg border border-border p-4'

export function PainelParametrosVendas({ podeAlterar }: { podeAlterar: boolean }) {
  const [travarForma, setTravarForma] = useState(REGRAS_PAGAMENTO_PADRAO.travarFormaMaisCara)
  const [travarCredito, setTravarCredito] = useState(REGRAS_PAGAMENTO_PADRAO.travarCreditoDeFormaMaisCara)
  const [dias, setDias] = useState('')
  const [validade, setValidade] = useState('')
  const [diasRetirada, setDiasRetirada] = useState('')
  const [horasEspera, setHorasEspera] = useState('')
  const [acaoVencida, setAcaoVencida] = useState<AcaoRetiradaVencida>(PARAMETROS_VENDAS_PADRAO.acaoRetiradaVencida)
  const [permitirSemCadastro, setPermitirSemCadastro] = useState(PARAMETROS_VENDAS_PADRAO.permitirClienteSemCadastro)
  const [permitirPf, setPermitirPf] = useState(PARAMETROS_VENDAS_PADRAO.permitirVendaPessoaFisica)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState<{ texto: string; erro: boolean } | null>(null)

  function aplicar(parametros: unknown) {
    const p = normalizarParametrosVendas(parametros)
    setDias(String(p.diasMaximoEntrega))
    setValidade(String(p.validadeOrcamentoDias))
    setDiasRetirada(String(p.diasRetirada))
    setHorasEspera(String(p.horasEsperaPagamento))
    setAcaoVencida(p.acaoRetiradaVencida)
    setPermitirSemCadastro(p.permitirClienteSemCadastro)
    setPermitirPf(p.permitirVendaPessoaFisica)
    setTravarForma(p.regrasPagamento.travarFormaMaisCara)
    setTravarCredito(p.regrasPagamento.travarCreditoDeFormaMaisCara)
  }

  useEffect(() => {
    clienteHttp
      .get<{ parametros: ParametrosVendas }>('/configuracoes/parametros-vendas')
      .then(({ data }) => aplicar(data.parametros))
      .catch((erro) => setMensagem({ texto: extrairMensagemApi(erro, 'N??o foi poss??vel carregar os par??metros de vendas.'), erro: true }))
      .finally(() => setCarregando(false))
  }, [])

  const proposta = {
    regrasPagamento: { travarFormaMaisCara: travarForma, travarCreditoDeFormaMaisCara: travarCredito },
    diasMaximoEntrega: dias.trim() === '' ? NaN : Number(dias),
    permitirClienteSemCadastro: permitirSemCadastro,
    permitirVendaPessoaFisica: permitirPf,
    validadeOrcamentoDias: validade.trim() === '' ? NaN : Number(validade),
    diasRetirada: diasRetirada.trim() === '' ? NaN : Number(diasRetirada),
    acaoRetiradaVencida: acaoVencida,
    horasEsperaPagamento: horasEspera.trim() === '' ? NaN : Number(horasEspera),
  }
  const problema = validarParametrosVendas(proposta)
  // Erro de cada campo, para aparecer embaixo do campo certo.
  const erroValidade = validarParametrosVendas({ diasMaximoEntrega: 0, validadeOrcamentoDias: proposta.validadeOrcamentoDias })
  const erroDias = validarParametrosVendas({ diasMaximoEntrega: proposta.diasMaximoEntrega })
  const erroRetirada = validarParametrosVendas({ diasMaximoEntrega: 0, diasRetirada: proposta.diasRetirada })
  const erroEspera = validarParametrosVendas({ diasMaximoEntrega: 0, horasEsperaPagamento: proposta.horasEsperaPagamento })
  const bloqueado = carregando || !podeAlterar

  async function salvar() {
    if (problema) {
      setMensagem({ texto: problema, erro: true })
      return
    }
    setSalvando(true)
    setMensagem(null)
    try {
      const { data } = await clienteHttp.put<{ parametros: ParametrosVendas }>('/configuracoes/parametros-vendas', proposta)
      aplicar(data.parametros)
      setMensagem({ texto: 'Par??metros de vendas salvos.', erro: false })
    } catch (erro) {
      setMensagem({ texto: extrairMensagemApi(erro, 'N??o foi poss??vel salvar os par??metros de vendas.'), erro: true })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <CardPadrao>
      <div className="space-y-6">
        {/* Duas colunas em tela larga: Cliente/Or??amento/Entrega ?? esquerda; Retirada/Pagamento ?? direita. */}
        <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-6">
        <section className={CLASSES_SECAO} aria-labelledby="titulo-secao-cliente">
          <h2 id="titulo-secao-cliente" className="text-base font-semibold">Cliente</h2>
        <fieldset className="space-y-2" disabled={bloqueado}>
          <legend className="text-sm font-medium">Permitir vender para cliente sem cadastro?</legend>
          <div className="flex gap-6">
            <label htmlFor="permitir-cliente-sem-cadastro-sim" className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                id="permitir-cliente-sem-cadastro-sim"
                name="permitir-cliente-sem-cadastro"
                value="sim"
                className="h-4 w-4"
                checked={permitirSemCadastro}
                onChange={() => setPermitirSemCadastro(true)}
              />
              Sim
            </label>
            <label htmlFor="permitir-cliente-sem-cadastro-nao" className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                id="permitir-cliente-sem-cadastro-nao"
                name="permitir-cliente-sem-cadastro"
                value="nao"
                className="h-4 w-4"
                checked={!permitirSemCadastro}
                onChange={() => setPermitirSemCadastro(false)}
              />
              N??o
            </label>
          </div>
          <p className="text-sm text-muted-foreground">
            {permitirSemCadastro
              ? 'Sim: no or??amento o vendedor pode buscar o cliente no cadastro ou digitar o nome.'
              : 'N??o: no or??amento o cliente s?? pode ser escolhido do cadastro, em ???Buscar cliente???.'}
          </p>
        </fieldset>

        <fieldset className="space-y-2" disabled={bloqueado}>
          <legend className="text-sm font-medium">Permitir vender para PF?</legend>
          <div className="flex gap-6">
            <label htmlFor="permitir-venda-pf-sim" className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                id="permitir-venda-pf-sim"
                name="permitir-venda-pf"
                value="sim"
                className="h-4 w-4"
                checked={permitirPf}
                onChange={() => setPermitirPf(true)}
              />
              Sim
            </label>
            <label htmlFor="permitir-venda-pf-nao" className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                id="permitir-venda-pf-nao"
                name="permitir-venda-pf"
                value="nao"
                className="h-4 w-4"
                checked={!permitirPf}
                onChange={() => setPermitirPf(false)}
              />
              N??o
            </label>
          </div>
          <p className="text-sm text-muted-foreground">
            {permitirPf
              ? 'Sim: pode cadastrar e vender para pessoa f??sica (CPF) e jur??dica (CNPJ).'
              : 'N??o: o sistema n??o deixa cadastrar cliente pessoa f??sica nem vender para CPF; o or??amento s?? aceita cliente com CNPJ. Clientes PF j?? cadastrados continuam no cadastro, mas n??o compram.'}
          </p>
        </fieldset>
        </section>

        <div className={CLASSES_SECAO}>
          <div>
            <h2 className="text-base font-semibold">Or??amento</h2>
            <p className="text-sm text-muted-foreground">
              Or??amento novo (ou copiado) vale de hoje at?? a quantidade de dias abaixo.
            </p>
          </div>
          <InputPadrao
            rotulo="Quantidade de dias para validade do or??amento"
            id="validade-orcamento-dias"
            name="validade-orcamento-dias"
            type="number"
            inputMode="numeric"
            min={1}
            max={365}
            step={1}
            value={validade}
            onChange={(e) => setValidade(e.target.value)}
            disabled={bloqueado}
            mensagemDeErro={!carregando && validade !== '' && erroValidade ? erroValidade : undefined}
          />
        </div>

        <div className={CLASSES_SECAO}>
          <div>
            <h2 className="text-base font-semibold">Entrega</h2>
            <p className="text-sm text-muted-foreground">
              No or??amento com tipo de entrega ???Entregar???, o vendedor escolhe a data e o per??odo (manh?? ou tarde).
              A data pode ir de hoje at?? a quantidade de dias abaixo.
            </p>
          </div>
          <InputPadrao
            rotulo="Quantidade de dias m??ximo para entrega"
            id="dias-maximo-entrega"
            name="dias-maximo-entrega"
            type="number"
            inputMode="numeric"
            min={0}
            max={365}
            step={1}
            value={dias}
            onChange={(e) => setDias(e.target.value)}
            disabled={bloqueado}
            mensagemDeErro={!carregando && dias !== '' && erroDias ? erroDias : undefined}
          />
        </div>
        </div>

        <div className="space-y-6">
        <div className={CLASSES_SECAO}>
          <div>
            <h2 className="text-base font-semibold">Retirada</h2>
            <p className="text-sm text-muted-foreground">
              No pedido com tipo de entrega ???A retirar???, o cliente tem at?? a quantidade de dias abaixo, contando da data
              do pedido, para retirar a mercadoria. O prazo aparece no pedido como ???Retirar at?????.
            </p>
          </div>
          <InputPadrao
            rotulo="Quantidade de dias para o cliente retirar a mercadoria"
            id="dias-retirada"
            name="dias-retirada"
            type="number"
            inputMode="numeric"
            min={0}
            max={365}
            step={1}
            value={diasRetirada}
            onChange={(e) => setDiasRetirada(e.target.value)}
            disabled={bloqueado}
            mensagemDeErro={!carregando && diasRetirada !== '' && erroRetirada ? erroRetirada : undefined}
          />
          <fieldset className="space-y-2" disabled={bloqueado}>
            <legend className="text-sm font-medium">
              A????o para clientes que n??o retiraram a mercadoria ???A retirar??? no prazo
            </legend>
            {OPCOES_ACAO_RETIRADA_VENCIDA.map((opcao) => (
              <label
                key={opcao.value}
                htmlFor={`acao-retirada-vencida-${opcao.value}`}
                className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-3 text-sm"
              >
                <input
                  type="radio"
                  id={`acao-retirada-vencida-${opcao.value}`}
                  name="acao-retirada-vencida"
                  value={opcao.value}
                  aria-label={opcao.label}
                  aria-describedby={`acao-retirada-vencida-${opcao.value}-explicacao`}
                  className="mt-0.5 h-4 w-4"
                  checked={acaoVencida === opcao.value}
                  onChange={() => setAcaoVencida(opcao.value)}
                />
                <span>
                  <span className="font-medium">{opcao.label}</span>
                  <span id={`acao-retirada-vencida-${opcao.value}-explicacao`} className="block text-muted-foreground">
                    {opcao.explicacao}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        </div>
        <div className={CLASSES_SECAO}>
          <div>
            <h2 className="text-base font-semibold">Pedido aguardando pagamento</h2>
            <p className="text-sm text-muted-foreground">
              O pedido que o vendedor fechou fica em Receber pagamento com o estoque reservado. Passada a quantidade de
              horas abaixo sem pagamento, contando da hora em que o pedido foi fechado, ele volta sozinho a or??amento: o pedido ?? cancelado,
              a reserva do estoque ?? solta e as contas a receber em aberto s??o canceladas.
            </p>
          </div>
          <InputPadrao
            rotulo="Quantidade de horas que o pedido espera o pagamento"
            id="horas-espera-pagamento"
            name="horas-espera-pagamento"
            type="number"
            inputMode="numeric"
            min={0}
            max={HORAS_ESPERA_PAGAMENTO_MAXIMO}
            step={1}
            value={horasEspera}
            onChange={(e) => setHorasEspera(e.target.value)}
            disabled={bloqueado}
            mensagemDeErro={!carregando && horasEspera !== '' && erroEspera ? erroEspera : undefined}
          />
          <p className="text-sm text-muted-foreground">
            {Number(horasEspera) > 0
              ? `Com ${Number(horasEspera)} hora(s), um pedido fechado agora volta a or??amento se n??o for pago em ${Number(horasEspera)} hora(s)${Number(horasEspera) >= 48 ? ` (cerca de ${Math.round(Number(horasEspera) / 24)} dias)` : ''}. Pedido que j?? recebeu algum valor n??o volta sozinho.`
              : '0 = desligado: o pedido fica em Receber pagamento at?? ser pago.'}
          </p>
        </div>
        <div className={CLASSES_SECAO}>
          <div>
            <h2 className="text-base font-semibold">Pagamento no caixa</h2>
            <p className="text-sm text-muted-foreground">
              Cada condi????o de pagamento tem um custo para a empresa (taxa do cart??o, do boleto???). As travas abaixo comparam
              o custo do que o cliente quer usar no caixa com o do que foi negociado no or??amento.
            </p>
          </div>
          <fieldset className="space-y-2" disabled={bloqueado}>
            <legend className="text-sm font-medium">Travas</legend>
            <label htmlFor="travar-forma-mais-cara" className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-3 text-sm">
              <input
                type="checkbox"
                id="travar-forma-mais-cara"
                name="travar-forma-mais-cara"
                className="mt-0.5 h-4 w-4"
                checked={travarForma}
                onChange={(e) => setTravarForma(e.target.checked)}
              />
              <span>
                <span className="font-medium">N??o receber em forma mais cara que a negociada</span>
                <span className="block text-muted-foreground">
                  Ex.: o vendedor negociou cart??o de cr??dito em 1x e o cliente quer pagar em 12x. O caixa s?? recebe na forma
                  negociada ou em outra de custo igual ou menor; para mudar, o vendedor renegocia o or??amento.
                </span>
              </span>
            </label>
            <label htmlFor="travar-credito-forma-mais-cara" className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-3 text-sm">
              <input
                type="checkbox"
                id="travar-credito-forma-mais-cara"
                name="travar-credito-forma-mais-cara"
                className="mt-0.5 h-4 w-4"
                checked={travarCredito}
                onChange={(e) => setTravarCredito(e.target.checked)}
              />
              <span>
                <span className="font-medium">N??o usar cr??dito do cliente que veio de forma mais cara</span>
                <span className="block text-muted-foreground">
                  Ex.: o cr??dito de uma devolu????o de venda paga no cart??o em 12x n??o entra em uma venda negociada no dinheiro.
                  Vale para os cr??ditos gerados a partir de agora (os antigos n??o t??m a forma de origem gravada).
                </span>
              </span>
            </label>
          </fieldset>
          <p className="text-sm text-muted-foreground">
            O custo de cada condi????o (e de cada quantidade de parcelas no cart??o de cr??dito) ?? cadastrado em Configura????es ???
            Financeiro ??? Condi????es de Pagamento, no campo ???Custo para a empresa???. Condi????o sem custo cadastrado conta como 0%.
          </p>
        </div>
        </div>
        </div>
        {!podeAlterar ? (
          <p className="text-sm text-muted-foreground">Voc?? pode ver, mas s?? quem tem ???Configura????es: editar??? altera.</p>
        ) : null}
        <div className="flex items-center gap-3">
          <BotaoPrimario type="button" onClick={() => void salvar()} disabled={carregando || salvando || !podeAlterar}>
            {salvando ? 'Salvando???' : 'Salvar par??metros'}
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
