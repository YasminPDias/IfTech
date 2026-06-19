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
    comments: 'ifticket.comments',
    users: 'ifticket.users',
    accessibility: 'ifticket.accessibility'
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

const defaultUsers = [
    { email: 'email@demo.com', senha: '123456', nome: 'Carlos Técnico', cargo: 'Técnico' },
    { email: 'marina@demo.com', senha: '123456', nome: 'Marina Cliente', cargo: 'Cliente' }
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
let usuariosRegistrados = lerStorage(storageKeys.users, defaultUsers);

let usuarioEmail = sessaoSalva ? sessaoSalva.email : 'email@demo.com';
let usuarioNome = sessaoSalva ? sessaoSalva.nome : 'Usuário Demo';
let usuarioCargo = sessaoSalva ? sessaoSalva.cargo : 'Técnico';

let stepperState = {
    categoria: null,
    desc: '',
    prior: ''
};
let chamadoEmRecusa = null;
let chamadoAtualIndex = null;
let protocoloDetalheAtual = null;
let chartTickets = null;

// SISTEMA DE NOTIFICAÇÕES TOAST
function mostrarToast(mensagem, tipo = 'info', duracao = 4000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast-custom toast-${tipo} shadow-sm`;

    let icon = 'ℹ️';
    if (tipo === 'success') icon = '✅';
    else if (tipo === 'danger') icon = '❌';
    else if (tipo === 'warning') icon = '⚠️';

    toast.innerHTML = `
        <span style="font-size: 1.2rem;">${icon}</span>
        <div class="toast-message">${escaparHtml(mensagem)}</div>
        <button type="button" class="toast-close" aria-label="Fechar notificação">&times;</button>
        <div class="toast-progress" style="animation-duration: ${duracao}ms;"></div>
    `;

    container.appendChild(toast);

    const dismissTimeout = setTimeout(() => {
        fecharToast(toast);
    }, duracao);

    toast.querySelector('.toast-close').addEventListener('click', () => {
        clearTimeout(dismissTimeout);
        fecharToast(toast);
    });
}

function fecharToast(toast) {
    toast.classList.add('toast-closing');
    toast.addEventListener('animationend', () => {
        toast.remove();
    });
}

// SISTEMA DE ACESSIBILIDADE
let acessibilidadePrefs = lerStorage(storageKeys.accessibility, {
    altoContraste: false,
    fontSize: 'normal'
});

function aplicarAcessibilidade() {
    if (acessibilidadePrefs.altoContraste) {
        document.body.classList.add('high-contrast');
    } else {
        document.body.classList.remove('high-contrast');
    }

    const html = document.documentElement;
    html.classList.remove('font-large', 'font-xl');
    if (acessibilidadePrefs.fontSize === 'large') {
        html.classList.add('font-large');
    } else if (acessibilidadePrefs.fontSize === 'xl') {
        html.classList.add('font-xl');
    }
}

function salvarAcessibilidade() {
    salvarStorage(storageKeys.accessibility, acessibilidadePrefs);
}

function toggleAltoContraste() {
    acessibilidadePrefs.altoContraste = !acessibilidadePrefs.altoContraste;
    salvarAcessibilidade();
    aplicarAcessibilidade();
    mostrarToast(
        acessibilidadePrefs.altoContraste ? 'Modo de Alto Contraste ativado' : 'Modo de Alto Contraste desativado',
        'info'
    );
    anunciarStatus(acessibilidadePrefs.altoContraste ? 'Modo de alto contraste ativado.' : 'Modo de alto contraste desativado.');
}

function alterarFontSize(tamanho) {
    acessibilidadePrefs.fontSize = tamanho;
    salvarAcessibilidade();
    aplicarAcessibilidade();

    let label = 'Padrão';
    if (tamanho === 'large') label = 'Grande';
    else if (tamanho === 'xl') label = 'Extra Grande';

    mostrarToast(`Texto ajustado para: ${label}`, 'info');
    anunciarStatus(`Tamanho da fonte ajustado para ${label}.`);
}

function setupAcessibilidadeEvents() {
    const btnToggle = document.getElementById('btn-acessibilidade-toggle');
    const menu = document.getElementById('acessibilidade-menu');
    const btnContraste = document.getElementById('btn-alto-contraste');
    const btnFontDiminuir = document.getElementById('btn-fonte-diminuir');
    const btnFontNormal = document.getElementById('btn-fonte-normal');
    const btnFontAumentar = document.getElementById('btn-fonte-aumentar');

    if (btnToggle && menu) {
        btnToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            const estaAberto = menu.style.display === 'block';
            menu.style.display = estaAberto ? 'none' : 'block';
            btnToggle.setAttribute('aria-expanded', !estaAberto);
        });

        document.addEventListener('click', (e) => {
            if (!menu.contains(e.target) && e.target !== btnToggle) {
                menu.style.display = 'none';
                btnToggle.setAttribute('aria-expanded', 'false');
            }
        });
    }

    if (btnContraste) btnContraste.addEventListener('click', toggleAltoContraste);
    
    if (btnFontDiminuir) {
        btnFontDiminuir.addEventListener('click', () => {
            if (acessibilidadePrefs.fontSize === 'xl') alterarFontSize('large');
            else if (acessibilidadePrefs.fontSize === 'large') alterarFontSize('normal');
            else mostrarToast('Tamanho mínimo de fonte já atingido', 'warning');
        });
    }

    if (btnFontNormal) {
        btnFontNormal.addEventListener('click', () => alterarFontSize('normal'));
    }

    if (btnFontAumentar) {
        btnFontAumentar.addEventListener('click', () => {
            if (acessibilidadePrefs.fontSize === 'normal') alterarFontSize('large');
            else if (acessibilidadePrefs.fontSize === 'large') alterarFontSize('xl');
            else mostrarToast('Tamanho máximo de fonte já atingido', 'warning');
        });
    }

    window.addEventListener('keydown', (e) => {
        if (e.altKey) {
            if (e.key === '1') {
                e.preventDefault();
                navegar('dash');
            } else if (e.key === '2') {
                e.preventDefault();
                if (usuarioCargo === 'Técnico') navegar('aceitar');
                else mostrarToast('Acesso restrito para técnicos.', 'warning');
            } else if (e.key === '3') {
                e.preventDefault();
                if (usuarioCargo === 'Cliente') navegar('novo');
                else mostrarToast('Acesso restrito para clientes.', 'warning');
            } else if (e.key === 'c' || e.key === 'C') {
                e.preventDefault();
                toggleAltoContraste();
            }
        }
    });
}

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
    salvarStorage(storageKeys.users, usuariosRegistrados);
}

function atualizarSessao(email, nome, cargo) {
    usuarioEmail = email;
    usuarioNome = nome;
    usuarioCargo = cargo;
    sessaoSalva = { email, nome, cargo };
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

function renderTickets(comSkeleton = false) {
    const corpoTabela = document.getElementById('corpo-tabela');
    if (!corpoTabela) {
        return;
    }

    const statusFiltro = document.getElementById('filter-status')?.value ?? 'todos';
    const prioridadeFiltro = document.getElementById('filter-priority')?.value ?? 'todos';

    if (comSkeleton) {
        corpoTabela.innerHTML = `
            <tr><td colspan="5"><div class="skeleton-row"></div></td></tr>
            <tr><td colspan="5"><div class="skeleton-row"></div></td></tr>
            <tr><td colspan="5"><div class="skeleton-row"></div></td></tr>
        `;
        setTimeout(() => {
            renderTickets(false);
        }, 650);
        return;
    }

    corpoTabela.innerHTML = '';

    const ticketsFiltrados = ticketsDashboard.filter((ticket) => {
        const statusMatch = statusFiltro === 'todos' || ticket.status === statusFiltro;
        const prioridadeMatch = prioridadeFiltro === 'todos' || ticket.prioridade === prioridadeFiltro;
        
        // Se for Cliente, vê apenas seus próprios chamados
        const roleMatch = usuarioCargo !== 'Cliente' || !ticket.criador || ticket.criador.toLowerCase() === usuarioEmail.toLowerCase();
        
        return statusMatch && prioridadeMatch && roleMatch;
    });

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

function aplicarRestricoesCargo(cargo) {
    const lNovo = document.getElementById('l-novo');
    const lAceitar = document.getElementById('l-aceitar');
    const btnCriarChamadoDash = document.querySelector('#tela-dash button.btn-if');

    if (cargo === 'Cliente') {
        if (lNovo) lNovo.style.display = 'block';
        if (lAceitar) lAceitar.style.display = 'none';
        if (btnCriarChamadoDash) btnCriarChamadoDash.style.display = 'block';
    } else { // Técnico
        if (lNovo) lNovo.style.display = 'none';
        if (lAceitar) lAceitar.style.display = 'block';
        if (btnCriarChamadoDash) btnCriarChamadoDash.style.display = 'none';
    }
}

function fazerLogin() {
    const email = document.getElementById('login-email').value.trim();
    const senha = document.getElementById('login-senha').value;
    const erroLogin = document.getElementById('err-login');
    const btnSubmit = document.getElementById('btn-login-submit');

    if (!email || !senha) {
        erroLogin.style.display = 'block';
        mostrarToast('Por favor, preencha todos os campos.', 'warning');
        return;
    }

    const usuarioEncontrado = usuariosRegistrados.find(
        (u) => u.email.toLowerCase() === email.toLowerCase() && u.senha === senha
    );

    if (usuarioEncontrado) {
        erroLogin.style.display = 'none';
        if (btnSubmit) btnSubmit.classList.add('btn-loading');

        setTimeout(() => {
            document.getElementById('tela-login').style.display = 'none';
            const telaEntrada = document.getElementById('tela-entrada');
            telaEntrada.style.display = 'flex';

            setTimeout(() => {
                telaEntrada.style.display = 'none';
                document.getElementById('container-principal').style.display = 'block';
                atualizarSessao(usuarioEncontrado.email, usuarioEncontrado.nome, usuarioEncontrado.cargo);
                if (btnSubmit) btnSubmit.classList.remove('btn-loading');
                
                mostrarToast(`Bem-vindo de volta, ${usuarioEncontrado.nome}!`, 'success');
                anunciarStatus('Login realizado com sucesso.');
                
                aplicarRestricoesCargo(usuarioEncontrado.cargo);
                navegar('dash');
            }, 1500);
        }, 800);
        return;
    }

    erroLogin.style.display = 'block';
    mostrarToast('E-mail ou senha incorretos.', 'danger');
}

function fazerRegistro() {
    const nome = document.getElementById('reg-nome').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const cargo = document.getElementById('reg-cargo').value;
    const senha = document.getElementById('reg-senha').value;
    const confSenha = document.getElementById('reg-conf-senha').value;
    const erroReg = document.getElementById('err-register');
    const btnSubmit = document.getElementById('btn-register-submit');

    if (!nome || !email || !cargo || !senha || !confSenha) {
        erroReg.textContent = '⚠️ Por favor, preencha todos os campos.';
        erroReg.style.display = 'block';
        mostrarToast('Preencha todos os campos para cadastrar.', 'warning');
        return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        erroReg.textContent = '⚠️ Digite um e-mail válido.';
        erroReg.style.display = 'block';
        mostrarToast('Formato de e-mail inválido.', 'warning');
        return;
    }

    if (senha.length < 6) {
        erroReg.textContent = '⚠️ A senha deve ter pelo menos 6 caracteres.';
        erroReg.style.display = 'block';
        mostrarToast('Senha muito curta (mínimo 6).', 'warning');
        return;
    }

    if (senha !== confSenha) {
        erroReg.textContent = '⚠️ As senhas não coincidem.';
        erroReg.style.display = 'block';
        mostrarToast('As senhas não coincidem.', 'warning');
        return;
    }

    if (usuariosRegistrados.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
        erroReg.textContent = '⚠️ Este e-mail já está cadastrado.';
        erroReg.style.display = 'block';
        mostrarToast('Este e-mail já possui cadastro.', 'danger');
        return;
    }

    erroReg.style.display = 'none';
    if (btnSubmit) btnSubmit.classList.add('btn-loading');

    setTimeout(() => {
        usuariosRegistrados.push({ nome, email, cargo, senha });
        salvarEstado();

        if (btnSubmit) btnSubmit.classList.remove('btn-loading');
        mostrarToast('Cadastro concluído com sucesso! Faça seu login.', 'success');

        document.getElementById('reg-nome').value = '';
        document.getElementById('reg-email').value = '';
        document.getElementById('reg-senha').value = '';
        document.getElementById('reg-conf-senha').value = '';

        toggleLoginRegistro(true);
        document.getElementById('login-email').value = email;
        document.getElementById('login-senha').focus();
    }, 1200);
}

function toggleLoginRegistro(mostrarLogin) {
    const formLogin = document.getElementById('form-login');
    const formRegister = document.getElementById('form-register');
    const erroLogin = document.getElementById('err-login');
    const erroReg = document.getElementById('err-register');

    if (erroLogin) erroLogin.style.display = 'none';
    if (erroReg) erroReg.style.display = 'none';

    if (mostrarLogin) {
        formLogin.style.display = 'block';
        formRegister.style.display = 'none';
        anunciarStatus('Exibindo formulário de login.');
    } else {
        formLogin.style.display = 'none';
        formRegister.style.display = 'block';
        anunciarStatus('Exibindo formulário de cadastro.');
    }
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
        toggleLoginRegistro(true);
        mostrarToast('Você saiu da sua conta.', 'info');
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
        renderTickets(true);
    }

    if (pagina === 'aceitar') {
        carregarChamados(true);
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

function carregarChamados(comSkeleton = false) {
    const lista = document.getElementById('lista-chamados');
    if (!lista) return;

    if (comSkeleton) {
        lista.innerHTML = `
            <div class="col-md-6 col-lg-4"><div class="card-if skeleton-loading" style="height: 180px;"></div></div>
            <div class="col-md-6 col-lg-4"><div class="card-if skeleton-loading" style="height: 180px;"></div></div>
            <div class="col-md-6 col-lg-4"><div class="card-if skeleton-loading" style="height: 180px;"></div></div>
        `;
        setTimeout(() => {
            carregarChamados(false);
        }, 650);
        return;
    }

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
        mostrarToast('Por favor, informe o motivo da recusa.', 'warning');
        anunciarStatus('Descreva o motivo antes de recusar.');
        return;
    }

    const chamadoId = chamadoEmRecusa.id;
    chamadosChegando.splice(chamadoEmRecusa.index, 1);
    fecharModal();
    carregarChamados();
    salvarEstado();
    mostrarToast(`Chamado ${chamadoId} recusado com sucesso.`, 'info');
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
    
    // Adicionar aos tickets do dashboard do técnico
    const protocolo = chamado.id;
    const novoTicket = {
        protocolo,
        assunto: chamado.assunto,
        prioridade: prioridade.toLowerCase(),
        prioridadeLabel: prioridade,
        status: 'andamento',
        statusLabel: 'Em Análise',
        categoria: 'Hardware',
        data: new Date().toLocaleDateString('pt-BR'),
        descricao: `Chamado aceito da fila de atendmento. Cliente: ${chamado.cliente}. Departamento: ${chamado.depart}.`
    };
    ticketsDashboard.unshift(novoTicket);
    
    chamadosChegando.splice(chamadoAtualIndex, 1);
    salvarEstado();
    
    mostrarToast(`Chamado ${protocolo} aceito! prioridade definida: ${prioridade}`, 'success');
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
        mostrarToast('Por favor, preencha todos os campos.', 'warning');
        return;
    }

    const btnSubmit = document.querySelector('[data-action="submit-ticket"]');
    if (btnSubmit) btnSubmit.classList.add('btn-loading');

    setTimeout(() => {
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
            descricao: `Descrição do chamado: ${dadosChamado.desc}`,
            criador: usuarioEmail
        };

        ticketsDashboard.unshift(novoChamado);
        salvarEstado();

        resetarStepper();
        if (btnSubmit) btnSubmit.classList.remove('btn-loading');

        mostrarToast(`Chamado ${protocolo} aberto com sucesso!`, 'success');
        navegar('espera');
        
        setTimeout(() => {
            navegar('chat');
            const boxChat = document.getElementById('box-chat');
            boxChat.innerHTML = `<div class="msg msg-tech">Sistema: Seu chamado ${escaparHtml(protocolo)} foi criado!</div>`;
            boxChat.innerHTML += `<div class="msg msg-user">${escaparHtml(usuarioNome)}: ${escaparHtml(dadosChamado.desc)}</div>`;
            anunciarStatus(`Chamado ${protocolo} criado com sucesso.`);
        }, 2000);
    }, 1200);
}

function adicionarComentarioDetalhes() {
    const input = document.getElementById('novo-comentario');
    const comentario = input.value.trim();
    if (!comentario) {
        mostrarToast('Digite um comentário para enviar.', 'warning');
        anunciarStatus('Digite um comentário para enviar.');
        return;
    }

    if (!protocoloDetalheAtual) {
        anunciarStatus('Abra um chamado antes de comentar.');
        return;
    }

    const protocolo = protocoloDetalheAtual;

    if (!comentariosPorChamado[protocolo]) {
        comentariosPorChamado[protocolo] = [];
    }

    comentariosPorChamado[protocolo].push({
        autor: 'Você',
        texto: comentario,
        data: 'Agora'
    });
    salvarEstado();
    renderComentariosDetalhes(protocolo);
    input.value = '';
    mostrarToast('Comentário enviado!', 'success');
    anunciarStatus('Comentário enviado com sucesso.');

    // Simular resposta automática do técnico para deixar a demo interativa
    setTimeout(() => {
        if (protocoloDetalheAtual === protocolo) {
            comentariosPorChamado[protocolo].push({
                autor: 'Técnico Carlos',
                texto: 'Entendido. Registrei a informação e já estou analisando no sistema.',
                data: 'Agora'
            });
            salvarEstado();
            if (protocoloDetalheAtual === protocolo) {
                renderComentariosDetalhes(protocolo);
                mostrarToast('Técnico Carlos respondeu ao seu chamado!', 'info');
                anunciarStatus('Técnico Carlos respondeu ao seu chamado.');
            }
        }
    }, 2000);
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

    document.getElementById('form-register').addEventListener('submit', (event) => {
        event.preventDefault();
        fazerRegistro();
    });

    const irRegistro = document.getElementById('btn-link-ir-registro');
    if (irRegistro) {
        irRegistro.addEventListener('click', () => {
            toggleLoginRegistro(false);
        });
    }

    const irLogin = document.getElementById('btn-link-ir-login');
    if (irLogin) {
        irLogin.addEventListener('click', () => {
            toggleLoginRegistro(true);
        });
    }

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

    aplicarAcessibilidade();
    setupAcessibilidadeEvents();

    if (sessaoSalva?.email) {
        usuarioEmail = sessaoSalva.email;
        usuarioNome = sessaoSalva.nome;
        usuarioCargo = sessaoSalva.cargo || 'Técnico';
        
        document.getElementById('tela-login').style.display = 'none';
        document.getElementById('container-principal').style.display = 'block';
        
        aplicarRestricoesCargo(usuarioCargo);
        navegar('dash');
        anunciarStatus('Sessão restaurada automaticamente.');
        return;
    }

    document.getElementById('container-principal').style.display = 'none';
    document.getElementById('tela-login').style.display = 'flex';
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
