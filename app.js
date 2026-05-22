const mapaCategorias = {
    hardware: '🖥️ Hardware',
    software: '💾 Software',
    conexao: '🌐 Conexão/Internet',
    acesso: '🔐 Acesso/Permissões'
};

const storageKeys = {
    session: 'ifticket.session',
    dashboard: 'ifticket.dashboard',
    queue: 'ifticket.queue',
    comments: 'ifticket.comments'
};

const defaultTicketsDashboard = [
    {
        protocolo: '#00452',
        assunto: 'Impressora Fiscal Falhou',
        prioridade: 'alta',
        prioridadeLabel: 'Alta',
        status: 'andamento',
        statusLabel: 'Em Análise',
        categoria: 'Hardware',
        data: '10/04/26',
        descricao: 'Descrição do chamado: A impressora fiscal parou de responder durante o expediente e precisa de suporte técnico.'
    },
    {
        protocolo: '#00455',
        assunto: 'Erro de Login ERP',
        prioridade: 'media',
        prioridadeLabel: 'Média',
        status: 'aberto',
        statusLabel: 'Aberto',
        categoria: 'Software',
        data: '10/04/26',
        descricao: 'Descrição do chamado: O usuário não consegue autenticar no ERP após a última atualização.'
    },
    {
        protocolo: '#00440',
        assunto: 'Configurar Wi-Fi',
        prioridade: 'baixa',
        prioridadeLabel: 'Baixa',
        status: 'concluido',
        statusLabel: 'Resolvido',
        categoria: 'Conexão',
        data: '10/04/26',
        descricao: 'Descrição do chamado: Foi necessária uma configuração simples para restabelecer a rede sem fio.'
    },
    {
        protocolo: '#00458',
        assunto: 'Servidor caiu',
        prioridade: 'alta',
        prioridadeLabel: 'Alta',
        status: 'andamento',
        statusLabel: 'Em Análise',
        categoria: 'Software',
        data: '10/04/26',
        descricao: 'Descrição do chamado: O servidor principal apresentou indisponibilidade e impactou o atendimento.'
    }
];

const defaultChamadosChegando = [
    { id: '#00461', cliente: 'Ana Silva', assunto: 'Scanner nao reconhece documentos', prioridade: 'alta', prioridadeLabel: 'Alta', depart: 'Administracao' },
    { id: '#00462', cliente: 'Joao Martins', assunto: 'Servidor caiu - Backup urgente', prioridade: 'critica', prioridadeLabel: 'Crítica', depart: 'TI' },
    { id: '#00463', cliente: 'Maria Oliveira', assunto: 'Impressora com papel preso', prioridade: 'media', prioridadeLabel: 'Média', depart: 'Vendas' },
    { id: '#00464', cliente: 'Pedro Costa', assunto: 'E-mail nao sincroniza', prioridade: 'media', prioridadeLabel: 'Média', depart: 'Financeiro' },
    { id: '#00465', cliente: 'Lucas Alves', assunto: 'Wi-Fi instavel na sala 305', prioridade: 'baixa', prioridadeLabel: 'Baixa', depart: 'Recursos Humanos' }
];

function lerStorage(chave, fallback) {
    try {
        const bruto = localStorage.getItem(chave);
        return bruto ? JSON.parse(bruto) : fallback;
    } catch {
        return fallback;
    }
}

function salvarStorage(chave, valor) {
    localStorage.setItem(chave, JSON.stringify(valor));
}

function clonarLista(lista) {
    return lista.map((item) => ({ ...item }));
}

function escaparHtml(texto) {
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

let ticketsDashboard = clonarLista(lerStorage(storageKeys.dashboard, defaultTicketsDashboard));
let chamadosChegando = clonarLista(lerStorage(storageKeys.queue, defaultChamadosChegando));
let comentariosPorChamado = lerStorage(storageKeys.comments, {});
let sessaoSalva = lerStorage(storageKeys.session, null);

let usuarioEmail = 'email@demo.com';
let usuarioNome = 'Usuário Demo';
let stepperState = {
    categoria: null,
    desc: '',
    prior: ''
};
let chamadoEmRecusa = null;
let chamadoAtualIndex = null;
let protocoloDetalheAtual = null;
let chartTickets = null;

function normalizarPrioridade(prioridade) {
    return String(prioridade || '').trim().toLowerCase();
}

function anunciarStatus(mensagem) {
    const regiao = document.getElementById('app-status');
    if (!regiao) {
        return;
    }

    regiao.textContent = mensagem;
}

function salvarEstado() {
    salvarStorage(storageKeys.dashboard, ticketsDashboard);
    salvarStorage(storageKeys.queue, chamadosChegando);
    salvarStorage(storageKeys.comments, comentariosPorChamado);
    salvarStorage(storageKeys.session, sessaoSalva);
}

function atualizarSessao(email, nome) {
    usuarioEmail = email;
    usuarioNome = nome;
    sessaoSalva = { email, nome };
    salvarEstado();
}

function limparSessao() {
    sessaoSalva = null;
    localStorage.removeItem(storageKeys.session);
}

function renderComentariosDetalhes(protocolo) {
    const lista = document.getElementById('comentarios-lista');
    const comentarios = comentariosPorChamado[protocolo] || [];

    if (!lista) {
        return;
    }

    if (!comentarios.length) {
        lista.innerHTML = '<p class="text-muted comment-empty">Ainda não há comentários. O técnico responderá em breve.</p>';
        return;
    }

    lista.innerHTML = comentarios
        .map((comentario) => `
            <div class="comment-card">
                <strong>${escaparHtml(comentario.autor)}:</strong> ${escaparHtml(comentario.texto)} <br><small style="color: #999; font-size: 0.75rem;">${escaparHtml(comentario.data)}</small>
            </div>
        `)
        .join('');
}

function atualizarEstadoBotao(idBotao, habilitado) {
    const botao = document.getElementById(idBotao);
    if (!botao) {
        return;
    }

    botao.style.opacity = habilitado ? '1' : '0.5';
    botao.style.cursor = habilitado ? 'pointer' : 'not-allowed';
    botao.dataset.disabled = habilitado ? 'false' : 'true';
}

function atualizarChart() {
    const canvas = document.getElementById('graficoTickets');
    if (!canvas || typeof Chart === 'undefined') {
        return;
    }

    if (chartTickets) {
        chartTickets.destroy();
    }

    chartTickets = new Chart(canvas, {
        type: 'line',
        data: {
            labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'],
            datasets: [{
                data: [5, 12, 8, 15, 20],
                borderColor: '#8e7dbe',
                backgroundColor: 'rgba(142, 125, 190, 0.1)',
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            plugins: { legend: { display: false } },
            scales: { y: { display: false } }
        }
    });
}

function renderTickets() {
    const corpoTabela = document.getElementById('corpo-tabela');
    if (!corpoTabela) {
        return;
    }

    const statusFiltro = document.getElementById('filter-status')?.value ?? 'todos';
    const prioridadeFiltro = document.getElementById('filter-priority')?.value ?? 'todos';

    corpoTabela.innerHTML = '';

    const ticketsFiltrados = ticketsDashboard.filter((ticket) => (statusFiltro === 'todos' || ticket.status === statusFiltro) && (prioridadeFiltro === 'todos' || ticket.prioridade === prioridadeFiltro));

    if (!ticketsFiltrados.length) {
        corpoTabela.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">Nenhum chamado corresponde aos filtros selecionados.</td></tr>';
        return;
    }

    ticketsFiltrados.forEach((ticket) => {
        const tr = document.createElement('tr');
        tr.dataset.status = ticket.status;
        tr.dataset.prioridade = ticket.prioridade;
        tr.innerHTML = `
            <td>${escaparHtml(ticket.protocolo)}</td>
            <td>${escaparHtml(ticket.assunto)}</td>
            <td><small class="text-${ticket.prioridade === 'alta' ? 'danger' : ticket.prioridade === 'media' ? 'warning' : 'success'}">${escaparHtml(ticket.prioridadeLabel)}</small></td>
            <td><span class="badge-if status-${ticket.status}">${escaparHtml(ticket.statusLabel)}</span></td>
            <td>
                <button type="button" class="btn btn-sm btn-light" data-action="ver-ticket" data-protocolo="${escaparHtml(ticket.protocolo)}" data-titulo="${escaparHtml(ticket.assunto)}" data-prioridade="${escaparHtml(ticket.prioridadeLabel)}" data-status="${escaparHtml(ticket.statusLabel)}" data-categoria="${escaparHtml(ticket.categoria)}" data-descricao="${escaparHtml(ticket.descricao)}">Ver</button>
            </td>
        `;
        corpoTabela.appendChild(tr);
    });
}

function fazerLogin() {
    const email = document.getElementById('login-email').value.trim();
    const senha = document.getElementById('login-senha').value;
    const erroLogin = document.getElementById('err-login');

    if (!email || !senha) {
        erroLogin.style.display = 'block';
        return;
    }

    if (email === 'email@demo.com' && senha === '123456') {
        erroLogin.style.display = 'none';
        document.getElementById('tela-login').style.display = 'none';
        const telaEntrada = document.getElementById('tela-entrada');
        telaEntrada.style.display = 'flex';

        setTimeout(() => {
            telaEntrada.style.display = 'none';
            document.getElementById('container-principal').style.display = 'block';
            atualizarSessao(email, email
                .split('@')[0]
                .split('.')
                .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
                .join(' '));
            anunciarStatus('Login realizado com sucesso.');
            navegar('dash');
        }, 2000);
        return;
    }

    erroLogin.style.display = 'block';
}

function fazerLogout() {
    const telaSaida = document.getElementById('tela-saida');
    telaSaida.style.display = 'flex';

    setTimeout(() => {
        telaSaida.style.display = 'none';
        document.getElementById('container-principal').style.display = 'none';
        document.getElementById('tela-login').style.display = 'flex';
        document.getElementById('login-email').value = '';
        document.getElementById('login-senha').value = '';
        document.getElementById('err-login').style.display = 'none';
        limparSessao();
        anunciarStatus('Logout realizado.');
    }, 2000);
}

function navegar(pagina) {
    const sections = document.querySelectorAll('#container-principal section');
    sections.forEach((section) => {
        section.style.display = 'none';
    });

    document.querySelectorAll('.sidebar-link').forEach((link) => {
        link.classList.remove('active');
    });

    const telaSelecionada = document.getElementById(`tela-${pagina}`);
    if (telaSelecionada) {
        telaSelecionada.style.display = 'block';
        telaSelecionada.setAttribute('tabindex', '-1');
    }

    if (pagina === 'perfil') {
        document.getElementById('perfil-nome').textContent = usuarioNome;
        document.getElementById('perfil-email').textContent = usuarioEmail;
    }

    if (pagina === 'dash') {
        atualizarChart();
        renderTickets();
    }

    if (pagina === 'aceitar') {
        carregarChamados();
    }

    if (pagina === 'novo') {
        resetarStepper();
    }

    const navLink = document.getElementById(`l-${pagina}`);
    if (navLink && !['chat', 'espera', 'perfil', 'detalhes', 'finalizado', 'feedback-aceito'].includes(pagina)) {
        navLink.classList.add('active');
    }

    if (telaSelecionada) {
        telaSelecionada.focus();
    }
}

function filtrarTabela() {
    renderTickets();
}

function enviarMsg() {
    const inp = document.getElementById('chat-input');
    const texto = inp.value.trim();
    if (!texto) {
        return;
    }

    const box = document.getElementById('box-chat');
    box.innerHTML += `<div class="msg msg-user">Marina: ${escaparHtml(texto)}</div>`;
    inp.value = '';
    box.scrollTop = box.scrollHeight;
}

function finalizarChamado() {
    navegar('finalizado');
    setTimeout(() => {
        navegar('dash');
    }, 3000);
}

function carregarChamados() {
    const lista = document.getElementById('lista-chamados');
    lista.innerHTML = '';

    chamadosChegando.forEach((chamado, index) => {
        const prioridadeClass = chamado.prioridade === 'critica' ? 'danger' : chamado.prioridade === 'alta' ? 'warning' : 'secondary';
        const card = document.createElement('div');
        card.className = 'col-md-6 col-lg-4';
        card.innerHTML = `
            <div class="card-chamado">
                <div class="d-flex justify-content-between align-items-start mb-2">
                    <h6 class="fw-bold text-primary">${escaparHtml(chamado.id)}</h6>
                    <span class="badge bg-${prioridadeClass}">${escaparHtml(chamado.prioridadeLabel)}</span>
                </div>
                <p class="chamado-assunto">${escaparHtml(chamado.assunto)}</p>
                <small class="text-muted">👤 ${escaparHtml(chamado.cliente)}</small><br>
                <small class="text-muted">🏢 ${escaparHtml(chamado.depart)}</small>
                <div class="d-flex gap-2 mt-3">
                    <button type="button" class="btn btn-sm btn-success rounded-pill flex-grow-1" data-action="accept-ticket" data-index="${index}">✓ Aceitar</button>
                    <button type="button" class="btn btn-sm btn-outline-danger rounded-pill flex-grow-1" data-action="reject-ticket" data-index="${index}">✕ Recusar</button>
                </div>
            </div>
        `;
        lista.appendChild(card);
    });
}

function abrirModalRecusa(index) {
    const chamado = chamadosChegando[index];
    chamadoEmRecusa = { id: chamado.id, index };
    document.getElementById('motivo-recusa').value = '';
    document.getElementById('modal-recusa').style.display = 'flex';
    anunciarStatus(`Chamado ${chamado.id} aberto para recusa.`);
}

function fecharModal() {
    document.getElementById('modal-recusa').style.display = 'none';
    chamadoEmRecusa = null;
}

function confirmarRecusa() {
    const motivo = document.getElementById('motivo-recusa').value.trim();
    if (!motivo) {
        document.getElementById('motivo-recusa').focus();
        anunciarStatus('Descreva o motivo antes de recusar.');
        return;
    }

    const chamadoId = chamadoEmRecusa.id;
    chamadosChegando.splice(chamadoEmRecusa.index, 1);
    fecharModal();
    carregarChamados();
    salvarEstado();
    anunciarStatus(`Chamado ${chamadoId} recusado com sucesso.`);
}

function aceitarChamado(index) {
    const chamado = chamadosChegando[index];
    document.getElementById('txt-prioridade-info').textContent = `Você aceitou o chamado de ${chamado.cliente}. Defina a prioridade baseado no problema descrito.`;
    chamadoAtualIndex = index;
    document.getElementById('modal-prioridade-tech').style.display = 'flex';
    anunciarStatus(`Chamado ${chamado.id} aguardando definição de prioridade.`);
}

function definirPrioridade(prioridade) {
    const chamado = chamadosChegando[chamadoAtualIndex];
    document.getElementById('modal-prioridade-tech').style.display = 'none';
    document.getElementById('txt-chamado-aceito').textContent = `✓ Você aceitou o atendimento de ${chamado.cliente} com prioridade ${prioridade}.`;
    navegar('feedback-aceito');
    chamadosChegando.splice(chamadoAtualIndex, 1);
    salvarEstado();
    anunciarStatus(`Chamado ${chamado.id} aceito com prioridade ${prioridade}.`);
    setTimeout(() => {
        navegar('dash');
    }, 2500);
}

function selecionarCategoria(cat, botao) {
    stepperState.categoria = cat;
    document.querySelectorAll('.stepper-option').forEach((btn) => btn.classList.remove('selected'));
    if (botao) {
        botao.classList.add('selected');
    }
    atualizarEstadoBotao('btn-proxima-1', true);
    anunciarStatus(`Categoria ${mapaCategorias[cat]} selecionada.`);
}

function resetarStepper() {
    stepperState = { categoria: null, desc: '', prior: '' };
    mostrarStep(1);
    document.getElementById('desc-novo').value = '';
    document.getElementById('prior-novo').value = '';
    document.getElementById('err-desc').style.display = 'none';
    document.getElementById('err-prior').style.display = 'none';
    document.getElementById('char-count').textContent = '0/1000 caracteres';
    atualizarEstadoBotao('btn-proxima-1', false);
    atualizarEstadoBotao('btn-proxima-2', false);
    document.querySelectorAll('.stepper-option').forEach((btn) => btn.classList.remove('selected'));
}

function validarDescricao() {
    const desc = document.getElementById('desc-novo').value.trim();
    const priorPreenchida = document.getElementById('prior-novo').value;

    if (!desc) {
        document.getElementById('err-desc').style.display = 'block';
        atualizarEstadoBotao('btn-proxima-2', false);
        return false;
    }

    document.getElementById('err-desc').style.display = 'none';
    stepperState.desc = desc;

    if (priorPreenchida) {
        atualizarEstadoBotao('btn-proxima-2', true);
    }

    return true;
}

function atualizarContagem() {
    const desc = document.getElementById('desc-novo').value;
    document.getElementById('char-count').textContent = `${desc.length}/1000 caracteres`;
    if (desc) {
        validarDescricao();
    }
}

function validarPrioridade() {
    const prior = document.getElementById('prior-novo').value;
    const descricaoPreenchida = document.getElementById('desc-novo').value.trim();

    if (prior) {
        document.getElementById('err-prior').style.display = 'none';
        stepperState.prior = prior;
        if (descricaoPreenchida) {
            atualizarEstadoBotao('btn-proxima-2', true);
        }
        return;
    }

    atualizarEstadoBotao('btn-proxima-2', false);
}

function mostrarStep(num) {
    document.getElementById('step-1').style.display = 'none';
    document.getElementById('step-2').style.display = 'none';
    document.getElementById('step-3').style.display = 'none';

    document.getElementById(`step-${num}`).style.display = 'block';

    ['step-1-indicator', 'step-2-indicator', 'step-3-indicator'].forEach((id) => document.getElementById(id).classList.remove('active'));
    ['line-1', 'line-2'].forEach((id) => document.getElementById(id).classList.remove('active'));

    for (let i = 1; i < num; i += 1) {
        document.getElementById(`step-${i}-indicator`).classList.add('active');
        if (i > 1) {
            document.getElementById(`line-${i - 1}`).classList.add('active');
        }
    }

    if (num > 1) {
        document.getElementById(`line-${num - 1}`).classList.add('active');
    }

    if (num === 3) {
        document.getElementById('review-categoria').textContent = mapaCategorias[stepperState.categoria];
        document.getElementById('review-prior').textContent = stepperState.prior;
        document.getElementById('review-desc').textContent = stepperState.desc;
    }

    anunciarStatus(`Etapa ${num} exibida.`);
}

function voltarStep(num) {
    mostrarStep(num);
    if (num === 1) {
        stepperState.categoria = null;
        document.querySelectorAll('.stepper-option').forEach((btn) => btn.classList.remove('selected'));
    }
    if (num === 2) {
        stepperState.desc = '';
        stepperState.prior = '';
        document.getElementById('desc-novo').value = '';
        document.getElementById('prior-novo').value = '';
        atualizarEstadoBotao('btn-proxima-2', false);
    }
}

function enviarChamado() {
    if (!stepperState.categoria || !stepperState.desc || !stepperState.prior) {
        anunciarStatus('Preencha todos os campos antes de enviar o chamado.');
        return;
    }

    const dadosChamado = { ...stepperState };
    const protocolo = `#00${Math.floor(Math.random() * 9000) + 1000}`;
    const novoChamado = {
        protocolo,
        assunto: dadosChamado.desc.slice(0, 42),
        prioridade: normalizarPrioridade(dadosChamado.prior),
        prioridadeLabel: dadosChamado.prior,
        status: 'aberto',
        statusLabel: 'Aberto',
        categoria: mapaCategorias[dadosChamado.categoria].replace(/^.*?\s/, ''),
        data: new Date().toLocaleDateString('pt-BR'),
        descricao: `Descrição do chamado: ${dadosChamado.desc}`
    };

    ticketsDashboard.unshift(novoChamado);
    salvarEstado();

    resetarStepper();
    navegar('espera');
    setTimeout(() => {
        navegar('chat');
        const boxChat = document.getElementById('box-chat');
        boxChat.innerHTML = `<div class="msg msg-tech">Sistema: Seu chamado ${escaparHtml(protocolo)} foi criado!</div>`;
        boxChat.innerHTML += `<div class="msg msg-user">Marina: ${escaparHtml(dadosChamado.desc)}</div>`;
        anunciarStatus(`Chamado ${protocolo} criado com sucesso.`);
    }, 2000);
}

function adicionarComentarioDetalhes() {
    const input = document.getElementById('novo-comentario');
    const comentario = input.value.trim();
    if (!comentario) {
        anunciarStatus('Digite um comentário para enviar.');
        return;
    }

    if (!protocoloDetalheAtual) {
        anunciarStatus('Abra um chamado antes de comentar.');
        return;
    }

    if (!comentariosPorChamado[protocoloDetalheAtual]) {
        comentariosPorChamado[protocoloDetalheAtual] = [];
    }

    comentariosPorChamado[protocoloDetalheAtual].push({
        autor: 'Você',
        texto: comentario,
        data: 'Agora'
    });
    salvarEstado();
    renderComentariosDetalhes(protocoloDetalheAtual);
    input.value = '';
    anunciarStatus('Comentário enviado com sucesso.');
}

function carregarDetalhes(protocolo, titulo, prioridade, status, categoria, descricao) {
    protocoloDetalheAtual = protocolo;
    document.getElementById('det-titulo').textContent = titulo;
    document.getElementById('det-protocolo').textContent = `Protocolo: ${protocolo}`;
    document.getElementById('det-prior').textContent = prioridade;
    document.getElementById('det-status').textContent = status;
    document.getElementById('det-categoria').textContent = categoria;
    document.getElementById('det-data').textContent = '10/04/26';
    document.getElementById('det-desc').textContent = descricao;
    renderComentariosDetalhes(protocolo);
    navegar('detalhes');
}

function bindEvents() {
    document.getElementById('form-login').addEventListener('submit', (event) => {
        event.preventDefault();
        fazerLogin();
    });

    document.getElementById('login-email').addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            document.getElementById('login-senha').focus();
        }
    });

    document.getElementById('login-senha').addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            fazerLogin();
        }
    });

    document.getElementById('filter-status').addEventListener('change', filtrarTabela);
    document.getElementById('filter-priority').addEventListener('change', filtrarTabela);
    document.getElementById('desc-novo').addEventListener('blur', validarDescricao);
    document.getElementById('desc-novo').addEventListener('input', atualizarContagem);
    document.getElementById('prior-novo').addEventListener('change', validarPrioridade);
    document.getElementById('chat-input').addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            enviarMsg();
        }
    });

    document.addEventListener('click', (event) => {
        const nav = event.target.closest('[data-nav]');
        if (nav) {
            navegar(nav.dataset.nav);
            return;
        }

        const action = event.target.closest('[data-action]');
        if (!action) {
            const categoria = event.target.closest('[data-category]');
            if (categoria) {
                selecionarCategoria(categoria.dataset.category, categoria);
            }
            return;
        }

        switch (action.dataset.action) {
        case 'logout':
            fazerLogout();
            break;
        case 'attach-new':
            document.getElementById('attach-novo').click();
            break;
        case 'attach-chat':
            document.getElementById('attach-chat').click();
            break;
        case 'next-step-1':
            if (action.dataset.disabled !== 'true') {
                mostrarStep(2);
            }
            break;
        case 'next-step-2':
            if (action.dataset.disabled !== 'true') {
                mostrarStep(3);
            }
            break;
        case 'back-step-1':
            voltarStep(1);
            break;
        case 'back-step-2':
            voltarStep(2);
            break;
        case 'submit-ticket':
            enviarChamado();
            break;
        case 'send-comment':
            adicionarComentarioDetalhes();
            break;
        case 'finish-ticket':
            finalizarChamado();
            break;
        case 'close-recusa':
            fecharModal();
            break;
        case 'confirm-recusa':
            confirmarRecusa();
            break;
        case 'set-priority':
            definirPrioridade(action.dataset.priority);
            break;
        case 'accept-ticket':
            aceitarChamado(Number(action.dataset.index));
            break;
        case 'reject-ticket':
            abrirModalRecusa(Number(action.dataset.index));
            break;
        case 'ver-ticket':
            carregarDetalhes(
                action.dataset.protocolo,
                action.dataset.titulo,
                action.dataset.prioridade,
                action.dataset.status,
                action.dataset.categoria,
                action.dataset.descricao
            );
            break;
        default:
            break;
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            fecharModal();
            document.getElementById('modal-prioridade-tech').style.display = 'none';
        }
    });
}

function initApp() {
    bindEvents();
    atualizarEstadoBotao('btn-proxima-1', false);
    atualizarEstadoBotao('btn-proxima-2', false);

    if (sessaoSalva?.email) {
        usuarioEmail = sessaoSalva.email;
        usuarioNome = sessaoSalva.nome;
        document.getElementById('tela-login').style.display = 'none';
        document.getElementById('container-principal').style.display = 'block';
        navegar('dash');
        anunciarStatus('Sessão restaurada automaticamente.');
        return;
    }

    navegar('dash');
}

window.fazerLogin = fazerLogin;
window.fazerLogout = fazerLogout;
window.navegar = navegar;
window.filtrarTabela = filtrarTabela;
window.enviarMsg = enviarMsg;
window.finalizarChamado = finalizarChamado;
window.carregarChamados = carregarChamados;
window.abrirModalRecusa = abrirModalRecusa;
window.fecharModal = fecharModal;
window.confirmarRecusa = confirmarRecusa;
window.aceitarChamado = aceitarChamado;
window.definirPrioridade = definirPrioridade;
window.selecionarCategoria = selecionarCategoria;
window.resetarStepper = resetarStepper;
window.validarDescricao = validarDescricao;
window.atualizarContagem = atualizarContagem;
window.validarPrioridade = validarPrioridade;
window.mostrarStep = mostrarStep;
window.voltarStep = voltarStep;
window.enviarChamado = enviarChamado;
window.adicionarComentarioDetalhes = adicionarComentarioDetalhes;
window.carregarDetalhes = carregarDetalhes;

window.addEventListener('DOMContentLoaded', initApp);
