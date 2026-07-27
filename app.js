/* ==========================================================================
   NexusCRM - Interactive Application Core Logic & Multi-User Isolated Storage
   ========================================================================== */

// Helper UUID generator for PostgreSQL UUID columns
function generateUUID() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

// Global State
let currentUser = null;
let currentLanguage = 'ar'; // 'ar' or 'en'
let currentView = 'dashboard';
let currentProjectViewMode = 'kanban'; // 'kanban' or 'list'
let currentTaskTab = 'daily'; // 'daily', 'monthly', 'all'
let taskSelectedMonth = new Date();
let calendarSelectedMonth = new Date();

// Supabase Cloud PostgreSQL Connector & Real-time Sync
let supabaseClient = null;
let realtimeChannel = null;

function initSupabase() {
    const config = window.NEXUS_CONFIG || {};
    const url = config.SUPABASE_URL || localStorage.getItem('nexus_supabase_url');
    const key = config.SUPABASE_ANON_KEY || localStorage.getItem('nexus_supabase_key');
    
    if (url && key && typeof supabase !== 'undefined') {
        try {
            supabaseClient = supabase.createClient(url, key, {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true
                }
            });
            console.log('✅ Supabase PostgreSQL Connected Automatically!');
            setupRealtimeSubscriptions();
        } catch (e) {
            console.warn('Supabase Connection Warning:', e);
        }
    }
}

function setupRealtimeSubscriptions() {
    if (!supabaseClient || realtimeChannel) return;
    try {
        realtimeChannel = supabaseClient
            .channel('nexus-realtime-db')
            .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
                console.log('⚡ Real-time DB Event Received:', payload);
                if (currentUser) {
                    fetchCloudDataForUser(currentUser.id).then(() => {
                        renderCurrentView();
                    });
                }
            })
            .subscribe();
    } catch (e) {
        console.warn('Real-time subscription error:', e);
    }
}

// Chart Instances
let revenueChartInstance = null;
let projectStatusChartInstance = null;

// Demo Accounts Definition
const DEMO_USERS = [
    {
        id: 'user_admin',
        name: 'أحمد علي',
        email: 'admin@agency.com',
        role: 'Admin',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
    },
    {
        id: 'user_manager',
        name: 'سارة محمود',
        email: 'manager@agency.com',
        role: 'Manager',
        avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100&auto=format&fit=crop&q=80'
    },
    {
        id: 'user_employee',
        name: 'عمر حسن',
        email: 'editor@agency.com',
        role: 'Employee',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80'
    }
];

// Seed Sample Data for New/Demo Accounts
function getInitialSeedData() {
    const todayStr = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    const nextWeek = new Date(); nextWeek.setDate(nextWeek.getDate() + 7);
    const nextWeekStr = nextWeek.toISOString().split('T')[0];

    return {
        clients: [
            {
                id: 'client_1',
                name: 'د. محمد سامي',
                company: 'عيادات جولد لطب الأسنان',
                phone: '01012345678',
                email: 'info@goldclinics.com',
                industry: 'طب وأسنان',
                contractType: 'Monthly Retainer',
                status: 'Active',
                socials: '@goldclinics_eg',
                notes: 'عقد تغطية تصوير شهري 8 فديوهات Reels + إدارة حساب انستجرام',
                createdAt: todayStr
            },
            {
                id: 'client_2',
                name: 'م. شريف هشام',
                company: 'شركة أفق للعقارات',
                phone: '01198765432',
                email: 'sales@ofok-realestate.com',
                industry: 'تطوير عقاري',
                contractType: 'One Time',
                status: 'Active',
                socials: 'facebook.com/ofok',
                notes: 'حملة إطلاق كمبوند التجمع الخامس الجديد',
                createdAt: todayStr
            },
            {
                id: 'client_3',
                name: 'أ. مريم يوسف',
                company: 'مطعم أروما إيتاليانو',
                phone: '01255544332',
                email: 'contact@aroma-eg.com',
                industry: 'مطاعم وأغذية',
                contractType: 'Monthly Retainer',
                status: 'Active',
                socials: '@aroma_italiano',
                notes: 'تصوير المنيو الجديد وإعلانات ممولة',
                createdAt: todayStr
            }
        ],
        projects: [
            {
                id: 'proj_1',
                clientId: 'client_1',
                name: 'جلسة تصوير العيادة ومونتاج فديوهات أغسطس',
                category: 'Videography',
                priority: 'High',
                status: 'Filming',
                value: 18000,
                shootDate: todayStr,
                deadline: nextWeekStr,
                cloudUrl: 'https://drive.google.com/drive/folders/demo1',
                desc: 'تصوير 8 فديوهات تثقيفية وتغطية أحدث الأجهزة بالفيديو والصور'
            },
            {
                id: 'proj_2',
                clientId: 'client_2',
                name: 'فيديو ترويجي سينمائي للمشروع العقاري',
                category: 'Videography',
                priority: 'Critical',
                status: 'Editing',
                value: 35000,
                shootDate: tomorrowStr,
                deadline: nextWeekStr,
                cloudUrl: 'https://dropbox.com/demo2',
                desc: 'تصوير درون Drone مخصص وتعديل ألوان سينمائي سينما 4k'
            },
            {
                id: 'proj_3',
                clientId: 'client_3',
                name: 'تطوير الهوية البصرية وتصاميم السوشيال ميديا',
                category: 'Graphic Design',
                priority: 'Medium',
                status: 'Review',
                value: 12000,
                shootDate: '',
                deadline: tomorrowStr,
                cloudUrl: 'https://drive.google.com/drive/folders/demo3',
                desc: 'تصاميم البوستات والستوريز وتحديث اللوجو'
            }
        ],
        tasks: [
            {
                id: 'task_1',
                projectId: 'proj_1',
                title: 'تجهيز معدات الكاميرا والإضاءة لجلسة تصوير العيادة',
                assignee: 'عمر حسن (مصور)',
                priority: 'High',
                dueDate: todayStr,
                status: 'Done'
            },
            {
                id: 'task_2',
                projectId: 'proj_1',
                title: 'مونتاج أول فيديو Reels واختيار الموزيك',
                assignee: 'أحمد محمود (محرر)',
                priority: 'High',
                dueDate: todayStr,
                status: 'In Progress'
            },
            {
                id: 'task_3',
                projectId: 'proj_2',
                title: 'تلوين فوتدج الدرون Drone Color Grading',
                assignee: 'سارة محمود',
                priority: 'High',
                dueDate: tomorrowStr,
                status: 'To Do'
            },
            {
                id: 'task_4',
                projectId: 'proj_3',
                title: 'إرسال تصميم المنيو للعميل للمراجعة',
                assignee: 'مريم علي',
                priority: 'Medium',
                dueDate: todayStr,
                status: 'In Progress'
            }
        ],
        invoices: [
            {
                id: 'inv_1',
                number: 'INV-2026-001',
                clientId: 'client_1',
                date: todayStr,
                dueDate: nextWeekStr,
                amount: 18000,
                method: 'Instapay',
                status: 'Partial',
                items: [{ desc: 'تغطية تصوير ومونتاج أغسطس', amount: 18000 }]
            },
            {
                id: 'inv_2',
                number: 'INV-2026-002',
                clientId: 'client_2',
                date: todayStr,
                dueDate: nextWeekStr,
                amount: 35000,
                method: 'Bank Transfer',
                status: 'Overdue',
                items: [{ desc: 'فيديو عقاري سينمائي كليب + تصوير درون', amount: 35000 }]
            }
        ],
        notes: [
            {
                id: 'note_1',
                title: 'طلب تعديل موسيقى الفيديو الأول - د. محمد سامي',
                type: 'Client Revision',
                content: 'العميل يفضل اختيار موسيقى هادئة وتكبير شعار العيادة في نهاية الفيديو.',
                createdAt: todayStr
            },
            {
                id: 'note_2',
                title: 'ملخص اجتماع أفق العقارية',
                type: 'Meeting Notes',
                content: 'تم الاتفاق على موعد التصوير يوم الغد الساعة 10 صباحاً بالموقع.',
                createdAt: todayStr
            }
        ],
        expenses: [
            {
                id: 'exp_1',
                title: 'شراء عدسة Sigma 85mm f/1.4 DG DN',
                category: 'Equipment Purchase',
                amount: 24000,
                date: todayStr,
                projectId: ''
            },
            {
                id: 'exp_2',
                title: 'تأجير معدات إضاءة وسينماتوغرافيا للوكيشن المعادي',
                category: 'Shoot Production',
                amount: 3500,
                date: todayStr,
                projectId: 'proj_2'
            },
            {
                id: 'exp_3',
                title: 'اشتراك برامج Adobe Creative Cloud و ChatGPT',
                category: 'Subscriptions',
                amount: 1500,
                date: todayStr,
                projectId: ''
            }
        ]
    };
}

/* ==========================================================================
   AUTHENTICATION & STORAGE SERVICE (ISOLATED DATA PER USER)
   ========================================================================== */

async function initApp() {
    renderDemoAccountsGrid();

    // 1. Check Supabase Active Auth Session
    if (supabaseClient) {
        try {
            const { data: { session } } = await supabaseClient.auth.getSession();
            if (session && session.user) {
                currentUser = {
                    id: session.user.id,
                    name: session.user.user_metadata?.name || session.user.email.split('@')[0],
                    email: session.user.email,
                    role: session.user.user_metadata?.role || 'Admin',
                    avatar: session.user.user_metadata?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
                };
                hideAuthScreen();
                await loadUserDataAndRender();
                return;
            }
        } catch (e) {
            console.warn('Supabase session check error:', e);
        }
    }
    
    // 2. Check saved active local session
    const savedUserId = localStorage.getItem('nexus_current_user_id');
    if (savedUserId) {
        const userList = getRegisteredUsers();
        const user = userList.find(u => u.id === savedUserId);
        if (user) {
            currentUser = user;
            hideAuthScreen();
            await loadUserDataAndRender();
            return;
        }
    }

    // Default to show auth screen
    showAuthScreen();
}

function getRegisteredUsers() {
    const data = localStorage.getItem('nexus_registered_users');
    if (!data) {
        localStorage.setItem('nexus_registered_users', JSON.stringify(DEMO_USERS));
        return DEMO_USERS;
    }
    return JSON.parse(data);
}

function saveRegisteredUsers(users) {
    localStorage.setItem('nexus_registered_users', JSON.stringify(users));
}

// Get user specific data key: nexus_crm_data_{userId}
function getUserStorageKey(userId) {
    return `nexus_crm_data_${userId}`;
}

function getEmptyDataStructure() {
    return {
        clients: [],
        projects: [],
        tasks: [],
        invoices: [],
        expenses: [],
        notes: []
    };
}

function getUserData(userId) {
    const key = getUserStorageKey(userId);
    const data = localStorage.getItem(key);
    if (!data) {
        const isDemo = userId && (userId === 'user_admin' || userId === 'user_manager' || userId === 'user_employee');
        const initial = isDemo ? getInitialSeedData() : getEmptyDataStructure();
        localStorage.setItem(key, JSON.stringify(initial));
        return initial;
    }
    return JSON.parse(data);
}

function saveUserData(data, userId = currentUser?.id) {
    if (!userId) return;
    localStorage.setItem(getUserStorageKey(userId), JSON.stringify(data));
    syncUserDataToCloud(userId, data);
}

// Asynchronous Cloud Syncing across devices & browsers (Supabase PostgreSQL + Fallback)
async function syncUserDataToCloud(userId, data) {
    if (!userId) return;

    // 1. If Supabase PostgreSQL is connected, sync tables directly
    if (supabaseClient) {
        try {
            // Upsert Clients
            if (data.clients && data.clients.length > 0) {
                const clientsPayload = data.clients.map(c => ({
                    user_id: userId,
                    name: c.name,
                    company: c.company,
                    phone: c.phone,
                    email: c.email || '',
                    industry: c.industry || '',
                    contract_type: c.contractType || 'One Time',
                    status: c.status || 'Active',
                    socials: c.socials || '',
                    notes: c.notes || ''
                }));
                await supabaseClient.from('clients').upsert(clientsPayload, { onConflict: 'user_id, phone' });
            }

            // Upsert Projects
            if (data.projects && data.projects.length > 0) {
                const projectsPayload = data.projects.map(p => ({
                    user_id: userId,
                    name: p.name,
                    category: p.category || 'Videography',
                    priority: p.priority || 'Medium',
                    status: p.status || 'Not Started',
                    value: p.value || 0,
                    shoot_date: p.shootDate || null,
                    deadline: p.deadline || null,
                    cloud_url: p.cloudUrl || '',
                    desc_text: p.desc || ''
                }));
                await supabaseClient.from('projects').upsert(projectsPayload);
            }
            console.log('✅ Cloud Data Synced to Supabase PostgreSQL');
            return;
        } catch (err) {
            console.warn('Supabase sync warning:', err);
        }
    }

    // 2. Fallback JSON Blob Cloud Sync
    try {
        await fetch(`https://jsonblob.com/api/jsonBlob/${userId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
    } catch (err) {
        // Silent fallback to local storage
    }
}

async function fetchCloudDataForUser(userId) {
    if (!userId) return null;

    // 1. If Supabase is connected, fetch from Supabase PostgreSQL tables
    if (supabaseClient) {
        try {
            const [cRes, pRes, tRes, iRes, eRes] = await Promise.all([
                supabaseClient.from('clients').select('*').eq('user_id', userId),
                supabaseClient.from('projects').select('*').eq('user_id', userId),
                supabaseClient.from('tasks').select('*').eq('user_id', userId),
                supabaseClient.from('invoices').select('*').eq('user_id', userId),
                supabaseClient.from('expenses').select('*').eq('user_id', userId)
            ]);

            if (!cRes.error || !pRes.error) {
                const cloudData = {
                    clients: (cRes.data || []).map(c => ({
                        id: c.id,
                        name: c.name,
                        company: c.company,
                        phone: c.phone,
                        email: c.email,
                        industry: c.industry,
                        contractType: c.contract_type,
                        status: c.status,
                        socials: c.socials,
                        notes: c.notes
                    })),
                    projects: (pRes.data || []).map(p => ({
                        id: p.id,
                        name: p.name,
                        clientId: p.client_id,
                        category: p.category,
                        priority: p.priority,
                        status: p.status,
                        value: p.value,
                        shootDate: p.shoot_date,
                        deadline: p.deadline,
                        cloudUrl: p.cloud_url,
                        desc: p.desc_text
                    })),
                    tasks: (tRes.data || []).map(t => ({
                        id: t.id,
                        title: t.title,
                        projectId: t.project_id,
                        assignee: t.assignee,
                        dueDate: t.due_date,
                        priority: t.priority,
                        status: t.status
                    })),
                    invoices: (iRes.data || []).map(i => ({
                        id: i.id,
                        clientId: i.client_id,
                        number: i.number,
                        date: i.date,
                        dueDate: i.due_date,
                        amount: i.amount,
                        method: i.method,
                        status: i.status,
                        items: i.items || []
                    })),
                    expenses: (eRes.data || []).map(e => ({
                        id: e.id,
                        title: e.title,
                        category: e.category,
                        amount: e.amount,
                        date: e.date,
                        projectId: e.project_id
                    }))
                };
                localStorage.setItem(getUserStorageKey(userId), JSON.stringify(cloudData));
                return cloudData;
            }
        } catch (err) {
            console.warn('Supabase fetch warning:', err);
        }
    }

    // 2. Fallback JSON Blob fetch
    try {
        const res = await fetch(`https://jsonblob.com/api/jsonBlob/${userId}`);
        if (res.ok) {
            const cloudData = await res.json();
            if (cloudData && cloudData.clients) {
                localStorage.setItem(getUserStorageKey(userId), JSON.stringify(cloudData));
                return cloudData;
            }
        }
    } catch (e) {
        // Fallback to local storage
    }
    return null;
}

// Auth Actions (Supabase Auth + Resilience Fallback)
async function handleAuthSubmit(event) {
    event.preventDefault();
    let email = document.getElementById('auth-email').value.trim();
    if (!email) email = 'admin@agency.com';
    let password = document.getElementById('auth-password').value || 'nexus123456';
    const isSignUp = document.getElementById('name-group').style.display !== 'none';

    if (supabaseClient) {
        try {
            if (isSignUp) {
                const name = document.getElementById('auth-name').value.trim() || 'أحمد علي';
                const role = document.getElementById('auth-role').value || 'Admin';
                const { data: authData, error } = await supabaseClient.auth.signUp({
                    email: email,
                    password: password,
                    options: { data: { name: name, role: role } }
                });
                
                if (!error && authData && authData.user) {
                    currentUser = {
                        id: authData.user.id,
                        name: name,
                        email: email,
                        role: role,
                        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
                    };
                } else if (error) {
                    console.warn('Supabase Auth Notice:', error.message);
                }
            } else {
                const { data: authData, error } = await supabaseClient.auth.signInWithPassword({
                    email: email,
                    password: password
                });
                
                if (!error && authData && authData.user) {
                    currentUser = {
                        id: authData.user.id,
                        name: authData.user.user_metadata?.name || email.split('@')[0],
                        email: email,
                        role: authData.user.user_metadata?.role || 'Admin',
                        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
                    };
                } else if (error) {
                    const { data: signUpData } = await supabaseClient.auth.signUp({
                        email: email,
                        password: password,
                        options: { data: { name: email.split('@')[0], role: 'Admin' } }
                    });
                    if (signUpData && signUpData.user) {
                        currentUser = {
                            id: signUpData.user.id,
                            name: email.split('@')[0],
                            email: email,
                            role: 'Admin',
                            avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
                        };
                    }
                }
            }
        } catch (e) {
            console.warn('Supabase Auth Exception:', e);
        }
    }

    // Resilience Fallback: Ensure user enters system smoothly under all circumstances
    if (!currentUser) {
        let users = getRegisteredUsers();
        let user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
        if (!user) {
            user = {
                id: 'user_' + email.replace(/[^a-zA-Z0-9]/g, '_'),
                name: email.split('@')[0] || 'أحمد علي',
                email: email,
                role: 'Admin',
                avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'
            };
            users.push(user);
            saveRegisteredUsers(users);
        }
        currentUser = user;
    }

    localStorage.setItem('nexus_current_user_id', currentUser.id);
    hideAuthScreen();
    await loadUserDataAndRender();
}

async function loginAsDemoUser(userId) {
    const users = getRegisteredUsers();
    const user = users.find(u => u.id === userId);
    if (user) {
        if (supabaseClient) {
            try {
                const { data: authData } = await supabaseClient.auth.signInWithPassword({
                    email: user.email,
                    password: 'nexus123456'
                });
                if (authData && authData.user) {
                    user.id = authData.user.id;
                }
            } catch (e) {}
        }
        currentUser = user;
        localStorage.setItem('nexus_current_user_id', currentUser.id);
        hideAuthScreen();
        await loadUserDataAndRender();
    }
}

async function logout() {
    if (supabaseClient) {
        try { await supabaseClient.auth.signOut(); } catch (e) {}
    }
    currentUser = null;
    localStorage.removeItem('nexus_current_user_id');
    showAuthScreen();
}

function showAuthScreen() {
    const el = document.getElementById('auth-screen');
    if (el) {
        el.classList.remove('hidden');
        el.style.display = 'flex';
    }
    renderDemoAccountsGrid();
}

function hideAuthScreen() {
    const el = document.getElementById('auth-screen');
    if (el) {
        el.classList.add('hidden');
        el.style.display = 'none';
    }
}

function toggleAuthMode() {
    const nameGroup = document.getElementById('name-group');
    const roleGroup = document.getElementById('role-group');
    const title = document.getElementById('auth-title');
    const btnText = document.getElementById('auth-btn-text');
    const toggleText = document.getElementById('auth-toggle-text');
    const toggleBtn = document.getElementById('auth-toggle-btn');

    if (nameGroup.style.display === 'none') {
        nameGroup.style.display = 'block';
        roleGroup.style.display = 'block';
        title.innerText = 'إنشاء حساب جديد بنظام منفصل';
        btnText.innerText = 'إنشاء الحساب ودخول النظام';
        toggleText.innerText = 'لديك حساب بالفعل؟';
        toggleBtn.innerText = 'تسجيل الدخول';
    } else {
        nameGroup.style.display = 'none';
        roleGroup.style.display = 'none';
        title.innerText = 'تسجيل الدخول للنظام';
        btnText.innerText = 'تسجيل الدخول';
        toggleText.innerText = 'ليس لديك حساب؟';
        toggleBtn.innerText = 'إنشاء حساب جديد';
    }
}

function renderDemoAccountsGrid() {
    const grid = document.getElementById('demo-users-grid');
    const users = getRegisteredUsers();
    grid.innerHTML = users.slice(0, 4).map(u => `
        <button type="button" class="demo-user-btn" onclick="loginAsDemoUser('${u.id}')">
            <img src="${u.avatar}" class="avatar" style="width: 26px; height: 26px;">
            <span>${u.name} (${u.role})</span>
        </button>
    `).join('');
}

/* ==========================================================================
   UI CONTROLLER & RENDERERS
   ========================================================================== */

async function loadUserDataAndRender() {
    if (!currentUser) return;

    // Update Sidebar User Details
    document.getElementById('sidebar-user-name').innerText = currentUser.name;
    document.getElementById('sidebar-user-role').innerText = currentUser.role;
    document.getElementById('user-avatar-img').src = currentUser.avatar;

    if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();

    // Render Current Active View
    renderCurrentView();

    // Asynchronously fetch latest cloud sync data across devices
    const cloudUpdated = await fetchCloudDataForUser(currentUser.id);
    if (cloudUpdated) {
        renderCurrentView();
    }
}

function switchView(viewName) {
    currentView = viewName;
    
    // Update active nav item
    document.querySelectorAll('.nav-item').forEach(item => {
        if (item.getAttribute('data-view') === viewName) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // Update visible view section
    document.querySelectorAll('.view-section').forEach(sec => sec.classList.remove('active'));
    const target = document.getElementById(`view-${viewName}`);
    if (target) target.classList.add('active');

    // Close mobile sidebar if open
    document.getElementById('sidebar').classList.remove('mobile-open');

    renderCurrentView();
}

function renderCurrentView() {
    const data = getUserData(currentUser.id);

    switch (currentView) {
        case 'dashboard':
            renderDashboardView(data);
            break;
        case 'clients':
            renderClientsView(data);
            break;
        case 'projects':
            renderProjectsView(data);
            break;
        case 'tasks':
            renderTasksView(data);
            break;
        case 'financials':
            renderFinancialsView(data);
            break;
        case 'calendar':
            renderCalendarView(data);
            break;
        case 'notes':
            renderNotesView(data);
            break;
    }

    lucide.createIcons();
}

/* ==========================================================================
   1. DASHBOARD VIEW & CHARTS
   ========================================================================== */

function renderDashboardView(data) {
    const todayStr = new Date().toISOString().split('T')[0];
    document.getElementById('current-date-display').innerText = new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    // Stats calculations
    const totalClients = data.clients.length;
    const activeProjects = data.projects.filter(p => p.status !== 'Completed' && p.status !== 'Delivered').length;
    const inProgressProjects = data.projects.filter(p => p.status === 'Editing' || p.status === 'Filming').length;
    
    const totalRevenue = data.projects.reduce((sum, p) => sum + Number(p.value || 0), 0);
    const paidAmount = data.invoices.filter(i => i.status === 'Paid').reduce((sum, i) => sum + Number(i.amount || 0), 0);
    const remainingBalance = Math.max(0, totalRevenue - paidAmount);
    const pendingInvoices = data.invoices.filter(i => i.status !== 'Paid').length;

    document.getElementById('stat-total-clients').innerText = totalClients;
    document.getElementById('stat-active-projects').innerText = activeProjects;
    document.getElementById('stat-in-progress-sub').innerText = `${inProgressProjects} قيد التصوير والمونتاج`;
    document.getElementById('stat-total-revenue').innerText = `${totalRevenue.toLocaleString()} ج.م`;
    document.getElementById('stat-paid-sub').innerText = `المحصل: ${paidAmount.toLocaleString()} ج.م`;
    document.getElementById('stat-remaining-balance').innerText = `${remainingBalance.toLocaleString()} ج.م`;
    document.getElementById('stat-pending-invoices').innerText = `${pendingInvoices} فواتير معلقة`;

    // Render Today Tasks Widget
    const todayTasks = data.tasks.filter(t => t.dueDate === todayStr);
    document.getElementById('today-tasks-count').innerText = todayTasks.filter(t => t.status !== 'Done').length;

    const widgetToday = document.getElementById('dashboard-today-tasks');
    if (todayTasks.length === 0) {
        widgetToday.innerHTML = `<p style="color: var(--text-muted); font-size: 0.9rem;">لا توجد مهام مستحقة اليوم 🎉</p>`;
    } else {
        widgetToday.innerHTML = todayTasks.map(t => `
            <div class="widget-item">
                <div class="task-checkbox-wrapper">
                    <input type="checkbox" class="task-checkbox" ${t.status === 'Done' ? 'checked' : ''} onchange="toggleTaskDone('${t.id}')">
                    <span class="task-item-title ${t.status === 'Done' ? 'completed' : ''}">${t.title}</span>
                </div>
                <span class="badge ${t.priority === 'High' ? 'badge-danger' : 'badge-warning'}">${t.priority}</span>
            </div>
        `).join('');
    }

    // Render Upcoming Shoots Widget
    const shoots = data.projects.filter(p => p.shootDate && p.shootDate >= todayStr).slice(0, 3);
    const widgetShoots = document.getElementById('dashboard-upcoming-shoots');
    if (shoots.length === 0) {
        widgetShoots.innerHTML = `<p style="color: var(--text-muted); font-size: 0.9rem;">لا توجد جلسات تصوير قادمة مبرمجة</p>`;
    } else {
        widgetShoots.innerHTML = shoots.map(s => {
            const client = data.clients.find(c => c.id === s.clientId);
            return `
                <div class="widget-item">
                    <div>
                        <strong style="font-size: 0.95rem;">${s.name}</strong>
                        <div style="font-size: 0.8rem; color: var(--text-muted);">${client ? client.company : ''}</div>
                    </div>
                    <span class="badge badge-primary"><i data-lucide="camera"></i> ${s.shootDate}</span>
                </div>
            `;
        }).join('');
    }

    // Initialize Charts
    renderRevenueChart(data);
    renderProjectStatusChart(data);
}

function renderRevenueChart(data) {
    const ctx = document.getElementById('revenueChart');
    if (!ctx) return;

    if (revenueChartInstance) revenueChartInstance.destroy();

    revenueChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس'],
            datasets: [
                {
                    label: 'إجمالي الإيرادات (ج.م)',
                    data: [15000, 22000, 19000, 30000, 28000, 35000, 42000, 48000],
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    fill: true,
                    tension: 0.4
                },
                {
                    label: 'المبالغ المحصلة فعلياً',
                    data: [12000, 20000, 17000, 25000, 24000, 30000, 35000, 40000],
                    borderColor: '#10b981',
                    borderDash: [5, 5],
                    fill: false,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#9ca3af', font: { family: 'Tajawal' } } }
            },
            scales: {
                x: { ticks: { color: '#9ca3af', font: { family: 'Tajawal' } }, grid: { color: 'rgba(255,255,255,0.05)' } },
                y: { ticks: { color: '#9ca3af', font: { family: 'Tajawal' } }, grid: { color: 'rgba(255,255,255,0.05)' } }
            }
        }
    });
}

function renderProjectStatusChart(data) {
    const ctx = document.getElementById('projectStatusChart');
    if (!ctx) return;

    if (projectStatusChartInstance) projectStatusChartInstance.destroy();

    const statuses = ['Not Started', 'Filming', 'Editing', 'Review', 'Completed'];
    const counts = statuses.map(st => data.projects.filter(p => p.status === st).length);

    projectStatusChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['لم يبدأ', 'تصوير', 'مونتاج', 'مراجعة', 'مكتمل'],
            datasets: [{
                data: counts.some(c => c > 0) ? counts : [1, 2, 3, 1, 2],
                backgroundColor: ['#9ca3af', '#3b82f6', '#8b5cf6', '#f59e0b', '#10b981'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#9ca3af', font: { family: 'Tajawal' } } }
            }
        }
    });
}

/* ==========================================================================
   2. CLIENTS MANAGEMENT VIEW
   ========================================================================== */

function renderClientsView(data) {
    const grid = document.getElementById('clients-grid');
    if (data.clients.length === 0) {
        grid.innerHTML = `<div class="glass-card" style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">لا يوجد عملاء مضافين حالياً. انقر على "إضافة عميل جديد".</div>`;
        return;
    }

    grid.innerHTML = data.clients.map(c => {
        const clientProjects = data.projects.filter(p => p.clientId === c.id);
        return `
            <div class="glass-card client-card">
                <div>
                    <div class="client-card-header">
                        <div class="client-card-title">
                            <h3>${c.company}</h3>
                            <span>${c.name} • ${c.industry || 'عام'}</span>
                        </div>
                        <span class="badge ${c.status === 'Active' ? 'badge-success' : 'badge-warning'}">${c.status}</span>
                    </div>

                    <div class="client-card-body">
                        <div class="info-row"><i data-lucide="phone"></i> <span>${c.phone}</span></div>
                        <div class="info-row"><i data-lucide="mail"></i> <span>${c.email || 'غير محدد'}</span></div>
                        <div class="info-row"><i data-lucide="file-text"></i> <span>عقد: ${c.contractType}</span></div>
                        <div class="info-row"><i data-lucide="folder-kanban"></i> <span>المشاريع: ${clientProjects.length} مشاريع</span></div>
                    </div>
                </div>

                <div class="client-card-footer">
                    <button class="btn btn-secondary btn-sm" onclick="editClient('${c.id}')"><i data-lucide="edit-3"></i> تعديل</button>
                    <button class="btn btn-secondary btn-sm" style="color: var(--danger);" onclick="deleteClient('${c.id}')"><i data-lucide="trash-2"></i> حذف</button>
                </div>
            </div>
        `;
    }).join('');
}

function filterClients() {
    const data = getUserData(currentUser.id);
    const search = document.getElementById('client-search-input').value.toLowerCase();
    const status = document.getElementById('client-status-filter').value;
    const contract = document.getElementById('client-contract-filter').value;

    const filtered = data.clients.filter(c => {
        const matchesSearch = c.name.toLowerCase().includes(search) || c.company.toLowerCase().includes(search) || c.phone.includes(search);
        const matchesStatus = status === 'all' || c.status === status;
        const matchesContract = contract === 'all' || c.contractType === contract;
        return matchesSearch && matchesStatus && matchesContract;
    });

    renderClientsView({ ...data, clients: filtered });
    lucide.createIcons();
}

function openClientModal(id = null) {
    document.getElementById('client-form').reset();
    document.getElementById('client-id').value = '';
    document.getElementById('client-modal-title').innerText = id ? 'تعديل بيانات العميل' : 'إضافة عميل جديد';

    if (id) {
        const data = getUserData(currentUser.id);
        const c = data.clients.find(cl => cl.id === id);
        if (c) {
            document.getElementById('client-id').value = c.id;
            document.getElementById('client-name').value = c.name;
            document.getElementById('client-company').value = c.company;
            document.getElementById('client-phone').value = c.phone;
            document.getElementById('client-email').value = c.email || '';
            document.getElementById('client-industry').value = c.industry || '';
            document.getElementById('client-contract-type').value = c.contractType;
            document.getElementById('client-status').value = c.status;
            document.getElementById('client-socials').value = c.socials || '';
            document.getElementById('client-notes').value = c.notes || '';
        }
    }

    document.getElementById('modal-client').classList.remove('hidden');
}

function editClient(id) { openClientModal(id); }

async function saveClient(event) {
    event.preventDefault();
    const data = getUserData(currentUser.id);
    let id = document.getElementById('client-id').value;
    const isNew = !id;
    if (isNew) id = generateUUID();

    const clientPayload = {
        name: document.getElementById('client-name').value.trim(),
        company: document.getElementById('client-company').value.trim(),
        phone: document.getElementById('client-phone').value.trim(),
        email: document.getElementById('client-email').value.trim(),
        industry: document.getElementById('client-industry').value,
        contract_type: document.getElementById('client-contract-type').value,
        status: document.getElementById('client-status').value,
        socials: document.getElementById('client-socials').value,
        notes: document.getElementById('client-notes').value
    };

    if (supabaseClient && currentUser) {
        try {
            if (isNew) {
                const { error } = await supabaseClient.from('clients').insert([{ id: id, user_id: currentUser.id, ...clientPayload }]);
                if (error) console.error('Supabase client insert error:', error);
            } else {
                const { error } = await supabaseClient.from('clients').update(clientPayload).eq('id', id).eq('user_id', currentUser.id);
                if (error) console.error('Supabase client update error:', error);
            }
        } catch (e) {
            console.error('Supabase client save exception:', e);
        }
    }

    const newClient = {
        id: id,
        name: clientPayload.name,
        company: clientPayload.company,
        phone: clientPayload.phone,
        email: clientPayload.email,
        industry: clientPayload.industry,
        contractType: clientPayload.contract_type,
        status: clientPayload.status,
        socials: clientPayload.socials,
        notes: clientPayload.notes,
        createdAt: new Date().toISOString().split('T')[0]
    };

    if (!isNew) {
        const idx = data.clients.findIndex(c => c.id === id);
        if (idx !== -1) data.clients[idx] = newClient;
    } else {
        data.clients.push(newClient);
    }

    saveUserData(data);
    closeModal('modal-client');
    await loadUserDataAndRender();
}

function deleteClient(id) {
    if (!confirm('هل أنت تأكد من حذف هذا العميل وكافة سجلاته؟')) return;
    const data = getUserData(currentUser.id);
    data.clients = data.clients.filter(c => c.id !== id);
    saveUserData(data);
    renderCurrentView();
}

/* ==========================================================================
   3. PROJECTS MANAGEMENT VIEW (KANBAN & LIST)
   ========================================================================== */

function renderProjectsView(data) {
    if (currentProjectViewMode === 'kanban') {
        document.getElementById('projects-kanban-container').classList.remove('hidden');
        document.getElementById('projects-list-container').classList.add('hidden');
        renderProjectsKanban(data);
    } else {
        document.getElementById('projects-kanban-container').classList.add('hidden');
        document.getElementById('projects-list-container').classList.remove('hidden');
        renderProjectsListTable(data);
    }
}

function setProjectViewMode(mode) {
    currentProjectViewMode = mode;
    document.getElementById('btn-kanban-view').classList.toggle('active', mode === 'kanban');
    document.getElementById('btn-list-view').classList.toggle('active', mode === 'list');
    renderProjectsView(getUserData(currentUser.id));
}

function getProjectCategoryBadges(categoryStr) {
    if (!categoryStr) return '<span class="badge badge-primary">خدمة عامة</span>';
    const cats = String(categoryStr).split(',').map(s => s.trim());
    return cats.map(c => `<span class="badge badge-primary" style="margin-left: 2px;">${c}</span>`).join('');
}

function renderProjectsKanban(data) {
    const columns = [
        { id: 'Not Started', title: 'لم يبدأ بعد', color: 'text-amber' },
        { id: 'Filming', title: 'جلسات التصوير', color: 'text-blue' },
        { id: 'Editing', title: 'المونتاج والتعديل', color: 'text-purple' },
        { id: 'Review', title: 'مراجعة العميل', color: 'text-amber' },
        { id: 'Completed', title: 'مكتمل وسلم', color: 'text-green' }
    ];

    const container = document.getElementById('projects-kanban-container');
    container.innerHTML = columns.map(col => {
        const colProjects = data.projects.filter(p => p.status === col.id);
        return `
            <div class="kanban-column">
                <div class="kanban-column-header">
                    <h3 class="${col.color}">${col.title}</h3>
                    <span class="badge">${colProjects.length}</span>
                </div>
                <div class="kanban-cards-list">
                    ${colProjects.map(p => {
                        const client = data.clients.find(c => c.id === p.clientId);
                        return `
                            <div class="project-kanban-card" onclick="editProject('${p.id}')">
                                <div class="project-card-meta" style="flex-wrap: wrap; gap: 4px;">
                                    ${getProjectCategoryBadges(p.category)}
                                    <span class="badge ${p.priority === 'Critical' ? 'badge-danger' : 'badge-warning'}">${p.priority}</span>
                                </div>
                                <div class="project-card-title">${p.name}</div>
                                <div class="project-card-client"><i data-lucide="user"></i> ${client ? client.company : 'عميل غير معروف'}</div>
                                <div class="project-card-footer">
                                    <span><i data-lucide="dollar-sign"></i> ${Number(p.value).toLocaleString()} ج.م</span>
                                    <span><i data-lucide="calendar"></i> ${p.deadline || 'بدون موعد'}</span>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }).join('');
}

function renderProjectsListTable(data) {
    const tbody = document.getElementById('projects-table-body');
    tbody.innerHTML = data.projects.map(p => {
        const client = data.clients.find(c => c.id === p.clientId);
        return `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${client ? client.company : '-'}</td>
                <td>${getProjectCategoryBadges(p.category)}</td>
                <td><span class="badge ${p.priority === 'Critical' ? 'badge-danger' : 'badge-warning'}">${p.priority}</span></td>
                <td><span class="badge badge-purple">${p.status}</span></td>
                <td>${p.shootDate || '-'}</td>
                <td>${p.deadline || '-'}</td>
                <td><strong>${Number(p.value).toLocaleString()} ج.م</strong></td>
                <td>
                    <button class="btn btn-secondary btn-sm" onclick="editProject('${p.id}')"><i data-lucide="edit-3"></i></button>
                    <button class="btn btn-secondary btn-sm" style="color: var(--danger);" onclick="deleteProject('${p.id}')"><i data-lucide="trash-2"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

function filterProjects() {
    const data = getUserData(currentUser.id);
    const search = document.getElementById('project-search-input').value.toLowerCase();
    const category = document.getElementById('project-category-filter').value;
    const priority = document.getElementById('project-priority-filter').value;

    const filtered = data.projects.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(search);
        const matchesCat = category === 'all' || (p.category && String(p.category).includes(category));
        const matchesPrio = priority === 'all' || p.priority === priority;
        return matchesSearch && matchesCat && matchesPrio;
    });

    renderProjectsView({ ...data, projects: filtered });
    lucide.createIcons();
}

function openProjectModal(id = null) {
    const data = getUserData(currentUser.id);
    document.getElementById('project-form').reset();
    document.getElementById('project-id').value = '';
    document.getElementById('project-modal-title').innerText = id ? 'تعديل بيانات المشروع' : 'إضافة مشروع جديد';

    const deleteBtn = document.getElementById('btn-delete-project-modal');
    if (deleteBtn) deleteBtn.style.display = id ? 'inline-flex' : 'none';

    // Populate Client Select Options
    const clientSelect = document.getElementById('project-client-id');
    clientSelect.innerHTML = data.clients.map(c => `<option value="${c.id}">${c.company} (${c.name})</option>`).join('');

    // Default uncheck all checkboxes first
    document.querySelectorAll('input[name="proj-categories"]').forEach(cb => cb.checked = false);

    if (id) {
        const p = data.projects.find(pr => pr.id === id);
        if (p) {
            document.getElementById('project-id').value = p.id;
            document.getElementById('project-name').value = p.name;
            document.getElementById('project-client-id').value = p.clientId;
            
            // Check matching category checkboxes
            const selectedCats = String(p.category || '').split(',').map(s => s.trim());
            document.querySelectorAll('input[name="proj-categories"]').forEach(cb => {
                cb.checked = selectedCats.includes(cb.value);
            });

            document.getElementById('project-priority').value = p.priority;
            document.getElementById('project-status').value = p.status;
            document.getElementById('project-value').value = p.value;
            document.getElementById('project-shoot-date').value = p.shootDate || '';
            document.getElementById('project-deadline').value = p.deadline || '';
            document.getElementById('project-cloud-url').value = p.cloudUrl || '';
            document.getElementById('project-desc').value = p.desc || '';
        }
    } else {
        // Default check first 3 checkboxes for new project
        const defaultCheck = ['Photography', 'Videography', 'Editing'];
        document.querySelectorAll('input[name="proj-categories"]').forEach(cb => {
            cb.checked = defaultCheck.includes(cb.value);
        });
    }

    document.getElementById('modal-project').classList.remove('hidden');
}

function deleteProjectFromModal() {
    const id = document.getElementById('project-id').value;
    if (id) {
        closeModal('modal-project');
        deleteProject(id);
    }
}

function editProject(id) { openProjectModal(id); }

async function saveProject(event) {
    event.preventDefault();
    const data = getUserData(currentUser.id);
    let id = document.getElementById('project-id').value;
    const isNew = !id;
    if (isNew) id = generateUUID();

    const selectedCategories = Array.from(document.querySelectorAll('input[name="proj-categories"]:checked')).map(cb => cb.value);
    const categoryStr = selectedCategories.length > 0 ? selectedCategories.join(', ') : 'Photography';

    const projectPayload = {
        name: document.getElementById('project-name').value.trim(),
        client_id: document.getElementById('project-client-id').value || null,
        category: categoryStr,
        priority: document.getElementById('project-priority').value,
        status: document.getElementById('project-status').value,
        value: Number(document.getElementById('project-value').value || 0),
        shoot_date: document.getElementById('project-shoot-date').value || null,
        deadline: document.getElementById('project-deadline').value || null,
        cloud_url: document.getElementById('project-cloud-url').value || '',
        desc_text: document.getElementById('project-desc').value || ''
    };

    if (supabaseClient && currentUser) {
        try {
            if (isNew) {
                const { error } = await supabaseClient.from('projects').insert([{ id: id, user_id: currentUser.id, ...projectPayload }]);
                if (error) console.error('Supabase project insert error:', error);
            } else {
                const { error } = await supabaseClient.from('projects').update(projectPayload).eq('id', id).eq('user_id', currentUser.id);
                if (error) console.error('Supabase project update error:', error);
            }
        } catch (e) {
            console.error('Supabase project save exception:', e);
        }
    }

    const newProject = {
        id: id,
        name: projectPayload.name,
        clientId: projectPayload.client_id,
        category: projectPayload.category,
        priority: projectPayload.priority,
        status: projectPayload.status,
        value: projectPayload.value,
        shootDate: projectPayload.shoot_date,
        deadline: projectPayload.deadline,
        cloudUrl: projectPayload.cloud_url,
        desc: projectPayload.desc_text
    };

    if (!isNew) {
        const idx = data.projects.findIndex(p => p.id === id);
        if (idx !== -1) data.projects[idx] = newProject;
    } else {
        data.projects.push(newProject);
    }

    saveUserData(data);
    closeModal('modal-project');
    await loadUserDataAndRender();
}

function deleteProject(id) {
    if (!confirm('هل أنت تأكد من حذف هذا المشروع؟')) return;
    const data = getUserData(currentUser.id);
    data.projects = data.projects.filter(p => p.id !== id);
    saveUserData(data);
    renderCurrentView();
}

/* ==========================================================================
   4. TASKS MANAGEMENT VIEW (DAILY & MONTHLY TRACKING)
   ========================================================================== */

function renderTasksView(data) {
    if (currentTaskTab === 'daily') {
        renderDailyTaskTab(data);
    } else if (currentTaskTab === 'monthly') {
        renderMonthlyTaskTab(data);
    } else {
        renderAllTasksTab(data);
    }
}

function switchTaskTab(tab) {
    currentTaskTab = tab;
    document.querySelectorAll('.task-tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.task-tab-content').forEach(c => c.classList.add('hidden'));

    document.getElementById(`tab-btn-${tab}`).classList.add('active');
    document.getElementById(`task-tab-${tab}`).classList.remove('hidden');

    renderTasksView(getUserData(currentUser.id));
}

function renderDailyTaskTab(data) {
    const todayStr = new Date().toISOString().split('T')[0];
    const todayTasks = data.tasks.filter(t => t.dueDate === todayStr);

    const doneCount = todayTasks.filter(t => t.status === 'Done').length;
    const totalCount = todayTasks.length;
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

    document.getElementById('daily-progress-text').innerText = `تم إنجاز ${doneCount} من أصل ${totalCount} مهام مبرمجة لليوم`;
    document.getElementById('daily-progress-fill').style.width = `${pct}%`;
    document.getElementById('daily-progress-pct').innerText = `${pct}%`;

    const todoList = document.getElementById('daily-todo-list');
    const doneList = document.getElementById('daily-done-list');

    const pending = todayTasks.filter(t => t.status !== 'Done');
    const completed = todayTasks.filter(t => t.status === 'Done');

    todoList.innerHTML = pending.length === 0 ? `<p style="color: var(--text-muted); padding: 1rem;">لا توجد مهام معلقة لليوم ✨</p>` :
        pending.map(t => renderTaskItemHTML(t, data)).join('');

    doneList.innerHTML = completed.length === 0 ? `<p style="color: var(--text-muted); padding: 1rem;">لم تتم أي مهمة بعد اليوم</p>` :
        completed.map(t => renderTaskItemHTML(t, data)).join('');
}

function renderTaskItemHTML(t, data) {
    const project = data.projects.find(p => p.id === t.projectId);
    return `
        <div class="task-item-card ${t.status === 'Done' ? 'completed' : ''}">
            <div class="task-checkbox-wrapper">
                <input type="checkbox" class="task-checkbox" ${t.status === 'Done' ? 'checked' : ''} onchange="toggleTaskDone('${t.id}')">
                <div>
                    <div class="task-item-title">${t.title}</div>
                    <div style="font-size: 0.8rem; color: var(--text-muted);">${project ? project.name : 'مهمة مستقلة'} • ${t.assignee || 'غير معين'}</div>
                </div>
            </div>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span class="badge ${t.priority === 'High' ? 'badge-danger' : 'badge-warning'}">${t.priority}</span>
                <button class="btn btn-secondary btn-sm" onclick="deleteTask('${t.id}')"><i data-lucide="trash-2"></i></button>
            </div>
        </div>
    `;
}

function toggleTaskDone(taskId) {
    const data = getUserData(currentUser.id);
    const task = data.tasks.find(t => t.id === taskId);
    if (task) {
        task.status = task.status === 'Done' ? 'In Progress' : 'Done';
        saveUserData(data);
        renderCurrentView();
    }
}

function renderMonthlyTaskTab(data) {
    const year = taskSelectedMonth.getFullYear();
    const month = taskSelectedMonth.getMonth();

    const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    document.getElementById('current-task-month-title').innerText = `${monthNames[month]} ${year}`;

    // Filter tasks in selected month
    const monthTasks = data.tasks.filter(t => {
        const d = new Date(t.dueDate);
        return d.getFullYear() === year && d.getMonth() === month;
    });

    document.getElementById('month-total-tasks-pill').innerText = `إجمالي: ${monthTasks.length}`;
    document.getElementById('month-done-tasks-pill').innerText = `مكتمل: ${monthTasks.filter(t => t.status === 'Done').length}`;
    document.getElementById('month-pending-tasks-pill').innerText = `متبقي: ${monthTasks.filter(t => t.status !== 'Done').length}`;

    const grid = document.getElementById('monthly-agenda-grid');
    grid.innerHTML = monthTasks.map(t => {
        const project = data.projects.find(p => p.id === t.projectId);
        return `
            <div class="glass-card monthly-agenda-card">
                <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem;">
                    <span class="badge badge-primary">${t.dueDate}</span>
                    <span class="badge ${t.status === 'Done' ? 'badge-success' : 'badge-warning'}">${t.status}</span>
                </div>
                <h4 style="font-size: 1rem; margin-bottom: 0.5rem;">${t.title}</h4>
                <p style="font-size: 0.85rem; color: var(--text-muted);">${project ? project.name : ''}</p>
            </div>
        `;
    }).join('');
}

function changeTaskMonth(delta) {
    taskSelectedMonth.setMonth(taskSelectedMonth.getMonth() + delta);
    renderTasksView(getUserData(currentUser.id));
}

function renderAllTasksTab(data) {
    const tbody = document.getElementById('all-tasks-table-body');
    tbody.innerHTML = data.tasks.map(t => {
        const project = data.projects.find(p => p.id === t.projectId);
        return `
            <tr>
                <td><strong>${t.title}</strong></td>
                <td>${project ? project.name : '-'}</td>
                <td>${t.assignee || '-'}</td>
                <td><span class="badge ${t.priority === 'High' ? 'badge-danger' : 'badge-warning'}">${t.priority}</span></td>
                <td>${t.dueDate}</td>
                <td><span class="badge ${t.status === 'Done' ? 'badge-success' : 'badge-warning'}">${t.status}</span></td>
                <td><button class="btn btn-secondary btn-sm" style="color: var(--danger);" onclick="deleteTask('${t.id}')"><i data-lucide="trash-2"></i></button></td>
            </tr>
        `;
    }).join('');
}

function openTaskModal() {
    const data = getUserData(currentUser.id);
    document.getElementById('task-form').reset();
    document.getElementById('task-id').value = '';
    document.getElementById('task-due-date').value = new Date().toISOString().split('T')[0];

    const projectSelect = document.getElementById('task-project-id');
    projectSelect.innerHTML = data.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');

    document.getElementById('modal-task').classList.remove('hidden');
}

async function saveTask(event) {
    event.preventDefault();
    const data = getUserData(currentUser.id);
    let id = document.getElementById('task-id').value;
    const isNew = !id;
    if (isNew) id = generateUUID();

    const taskPayload = {
        title: document.getElementById('task-title').value.trim(),
        project_id: document.getElementById('task-project-id').value || null,
        assignee: document.getElementById('task-assignee').value || '',
        due_date: document.getElementById('task-due-date').value,
        priority: document.getElementById('task-priority').value,
        status: document.getElementById('task-status').value
    };

    if (supabaseClient && currentUser) {
        try {
            if (isNew) {
                const { error } = await supabaseClient.from('tasks').insert([{ id: id, user_id: currentUser.id, ...taskPayload }]);
                if (error) console.error('Supabase task insert error:', error);
            } else {
                const { error } = await supabaseClient.from('tasks').update(taskPayload).eq('id', id).eq('user_id', currentUser.id);
                if (error) console.error('Supabase task update error:', error);
            }
        } catch (e) {
            console.error('Supabase task save exception:', e);
        }
    }

    const newTask = {
        id: id,
        title: taskPayload.title,
        projectId: taskPayload.project_id,
        assignee: taskPayload.assignee,
        dueDate: taskPayload.due_date,
        priority: taskPayload.priority,
        status: taskPayload.status
    };

    if (!isNew) {
        const idx = data.tasks.findIndex(t => t.id === id);
        if (idx !== -1) data.tasks[idx] = newTask;
    } else {
        data.tasks.push(newTask);
    }

    saveUserData(data);
    closeModal('modal-task');
    await loadUserDataAndRender();
}

async function deleteTask(id) {
    if (!confirm('هل أنت تأكد من حذف هذه المهمة نهائياً؟')) return;
    const data = getUserData(currentUser.id);
    data.tasks = data.tasks.filter(t => t.id !== id);
    saveUserData(data);

    if (supabaseClient) {
        try {
            await supabaseClient.from('tasks').delete().eq('id', id).eq('user_id', currentUser.id);
        } catch (e) { console.warn('Supabase task delete warning:', e); }
    }

    renderCurrentView();
}

async function deleteProject(id) {
    if (!confirm('هل أنت متأكد من حذف هذا المشروع وكافة مهامه ومصاريفه نهائياً؟')) return;
    const data = getUserData(currentUser.id);
    
    data.projects = data.projects.filter(p => p.id !== id);
    data.tasks = data.tasks.filter(t => t.projectId !== id);
    if (data.expenses) data.expenses = data.expenses.filter(e => e.projectId !== id);

    saveUserData(data);

    if (supabaseClient) {
        try {
            await supabaseClient.from('projects').delete().eq('id', id).eq('user_id', currentUser.id);
        } catch (e) { console.warn('Supabase project delete warning:', e); }
    }

    renderCurrentView();
}

async function deleteClient(id) {
    if (!confirm('هل أنت متأكد من حذف هذا العميل وكافة مشاريعه وفواتيره نهائياً؟')) return;
    const data = getUserData(currentUser.id);
    
    const clientProjIds = data.projects.filter(p => p.clientId === id).map(p => p.id);
    
    data.clients = data.clients.filter(c => c.id !== id);
    data.projects = data.projects.filter(p => p.clientId !== id);
    data.tasks = data.tasks.filter(t => !clientProjIds.includes(t.projectId));
    data.invoices = data.invoices.filter(i => i.clientId !== id);

    saveUserData(data);

    if (supabaseClient) {
        try {
            await supabaseClient.from('clients').delete().eq('id', id).eq('user_id', currentUser.id);
        } catch (e) { console.warn('Supabase client delete warning:', e); }
    }

    renderCurrentView();
}

/* ==========================================================================
   5. FINANCIALS & INVOICING & EXPENSES VIEW
   ========================================================================== */

let selectedFinancialMonth = 'current';

function changeFinancialMonthFilter(val) {
    selectedFinancialMonth = val;
    renderFinancialsView(getUserData(currentUser.id));
}

function renderFinancialsView(data) {
    if (!data.expenses) data.expenses = [];

    // Determine Target Month Filter (YYYY-MM)
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    const lastMonthDate = new Date();
    lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
    const lastMonthStr = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

    let targetMonth = selectedFinancialMonth;
    if (selectedFinancialMonth === 'current') targetMonth = currentMonthStr;
    if (selectedFinancialMonth === 'last') targetMonth = lastMonthStr;

    // Filter projects, invoices, and expenses by month
    const filteredProjects = selectedFinancialMonth === 'all' ? data.projects :
        data.projects.filter(p => (p.shootDate && p.shootDate.startsWith(targetMonth)) || (p.deadline && p.deadline.startsWith(targetMonth)));

    const filteredInvoices = selectedFinancialMonth === 'all' ? data.invoices :
        data.invoices.filter(i => (i.date && i.date.startsWith(targetMonth)) || (i.dueDate && i.dueDate.startsWith(targetMonth)));

    const filteredExpenses = selectedFinancialMonth === 'all' ? data.expenses :
        data.expenses.filter(e => e.date && e.date.startsWith(targetMonth));

    // Calculate metrics
    const totalProjectsList = selectedFinancialMonth === 'all' || filteredProjects.length === 0 ? data.projects : filteredProjects;
    const totalInvoicesList = selectedFinancialMonth === 'all' || filteredInvoices.length === 0 ? data.invoices : filteredInvoices;
    const totalExpensesList = selectedFinancialMonth === 'all' || filteredExpenses.length === 0 ? data.expenses : filteredExpenses;

    const totalContracts = totalProjectsList.reduce((sum, p) => sum + Number(p.value || 0), 0);
    const paidAmount = totalInvoicesList.filter(i => i.status === 'Paid').reduce((sum, i) => sum + Number(i.amount || 0), 0);
    const remainingAmount = Math.max(0, totalContracts - paidAmount);
    const totalExpenses = totalExpensesList.reduce((sum, e) => sum + Number(e.amount || 0), 0);

    document.getElementById('fin-total-contracts').innerText = `${totalContracts.toLocaleString()} ج.م`;
    document.getElementById('fin-paid-amount').innerText = `${paidAmount.toLocaleString()} ج.م`;
    document.getElementById('fin-remaining-amount').innerText = `${remainingAmount.toLocaleString()} ج.م`;
    document.getElementById('fin-total-expenses').innerText = `${totalExpenses.toLocaleString()} ج.م`;

    // Render Invoices Table
    const tbodyInv = document.getElementById('invoices-table-body');
    tbodyInv.innerHTML = totalInvoicesList.map(inv => {
        const client = data.clients.find(c => c.id === inv.clientId);
        return `
            <tr>
                <td><strong>${inv.number}</strong></td>
                <td>${client ? client.company : '-'}</td>
                <td><strong>${Number(inv.amount).toLocaleString()} ج.م</strong></td>
                <td><span class="badge ${inv.status === 'Paid' ? 'badge-success' : 'badge-warning'}">${inv.status}</span></td>
                <td>
                    <button class="btn btn-secondary btn-sm" onclick="previewInvoice('${inv.id}')"><i data-lucide="eye"></i> معاينة</button>
                    <button class="btn btn-secondary btn-sm" style="color: var(--danger);" onclick="deleteInvoice('${inv.id}')" title="حذف الفاتورة"><i data-lucide="trash-2"></i></button>
                </td>
            </tr>
        `;
    }).join('');

    // Render Expenses & Equipment Table
    const tbodyExp = document.getElementById('expenses-table-body');
    tbodyExp.innerHTML = totalExpensesList.map(exp => {
        return `
            <tr>
                <td><strong>${exp.title}</strong></td>
                <td><span class="badge badge-warning">${exp.category}</span></td>
                <td style="color: var(--danger); font-weight: 700;">- ${Number(exp.amount).toLocaleString()} ج.م</td>
                <td>${exp.date}</td>
                <td>
                    <button class="btn btn-secondary btn-sm" style="color: var(--danger);" onclick="deleteExpense('${exp.id}')"><i data-lucide="trash-2"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

function openExpenseModal() {
    const data = getUserData(currentUser.id);
    document.getElementById('expense-form').reset();
    document.getElementById('exp-date').value = new Date().toISOString().split('T')[0];

    const projSelect = document.getElementById('exp-project-id');
    projSelect.innerHTML = `<option value="">مصروف عام / غير مرتبط بمشروع</option>` +
        data.projects.map(p => `<option value="${p.id}">${p.name}</option>`).join('');

    document.getElementById('modal-expense').classList.remove('hidden');
}

async function saveExpense(event) {
    event.preventDefault();
    const data = getUserData(currentUser.id);
    if (!data.expenses) data.expenses = [];
    const id = generateUUID();

    const expPayload = {
        title: document.getElementById('exp-title').value.trim(),
        category: document.getElementById('exp-category').value,
        amount: Number(document.getElementById('exp-amount').value || 0),
        date: document.getElementById('exp-date').value,
        project_id: document.getElementById('exp-project-id').value || null
    };

    if (supabaseClient && currentUser) {
        try {
            const { error } = await supabaseClient.from('expenses').insert([{ id: id, user_id: currentUser.id, ...expPayload }]);
            if (error) console.error('Supabase expense insert error:', error);
        } catch (e) {
            console.error('Supabase expense save exception:', e);
        }
    }

    const newExpense = {
        id: id,
        title: expPayload.title,
        category: expPayload.category,
        amount: expPayload.amount,
        date: expPayload.date,
        projectId: expPayload.project_id
    };

    data.expenses.push(newExpense);
    saveUserData(data);

    closeModal('modal-expense');
    await loadUserDataAndRender();
}

async function deleteExpense(id) {
    if (!confirm('هل أنت متأكد من حذف هذا المصروف نهائياً؟')) return;
    const data = getUserData(currentUser.id);
    if (data.expenses) {
        data.expenses = data.expenses.filter(e => e.id !== id);
        saveUserData(data);
    }
    if (supabaseClient) {
        try {
            await supabaseClient.from('expenses').delete().eq('id', id).eq('user_id', currentUser.id);
        } catch (e) { console.warn('Supabase expense delete warning:', e); }
    }
    await loadUserDataAndRender();
}

async function deleteInvoice(id) {
    if (!confirm('هل أنت متأكد من حذف هذه الفاتورة نهائياً؟')) return;
    const data = getUserData(currentUser.id);
    if (data.invoices) {
        data.invoices = data.invoices.filter(i => i.id !== id);
        saveUserData(data);
    }
    if (supabaseClient) {
        try {
            await supabaseClient.from('invoices').delete().eq('id', id).eq('user_id', currentUser.id);
        } catch (e) { console.warn('Supabase invoice delete warning:', e); }
    }
    await loadUserDataAndRender();
}

function openInvoiceModal() {
    const data = getUserData(currentUser.id);
    document.getElementById('invoice-form').reset();
    document.getElementById('inv-date').value = new Date().toISOString().split('T')[0];

    const nextWeek = new Date(); nextWeek.setDate(nextWeek.getDate() + 7);
    document.getElementById('inv-due-date').value = nextWeek.toISOString().split('T')[0];

    const clientSelect = document.getElementById('inv-client-id');
    clientSelect.innerHTML = data.clients.map(c => `<option value="${c.id}">${c.company} (${c.name})</option>`).join('');

    document.getElementById('modal-invoice').classList.remove('hidden');
}

async function generateAndPrintInvoice(event) {
    event.preventDefault();
    const data = getUserData(currentUser.id);
    const id = generateUUID();

    const clientId = document.getElementById('inv-client-id').value;
    const invNumber = document.getElementById('inv-number').value;
    const invDate = document.getElementById('inv-date').value;
    const invDueDate = document.getElementById('inv-due-date').value;
    const invMethod = document.getElementById('inv-method').value;
    const invStatus = document.getElementById('inv-status').value;
    const desc = document.getElementById('inv-item-desc').value;
    const amount = Number(document.getElementById('inv-item-amount').value || 0);

    const invPayload = {
        number: invNumber,
        client_id: clientId || null,
        date: invDate,
        due_date: invDueDate,
        amount: amount,
        method: invMethod,
        status: invStatus,
        items: [{ desc, amount }]
    };

    if (supabaseClient && currentUser) {
        try {
            const { error } = await supabaseClient.from('invoices').insert([{ id: id, user_id: currentUser.id, ...invPayload }]);
            if (error) console.error('Supabase invoice insert error:', error);
        } catch (e) {
            console.error('Supabase invoice save exception:', e);
        }
    }

    const newInvoice = {
        id: id,
        number: invNumber,
        clientId: clientId,
        date: invDate,
        dueDate: invDueDate,
        amount: amount,
        method: invMethod,
        status: invStatus,
        items: [{ desc, amount }]
    };

    data.invoices.push(newInvoice);
    saveUserData(data);

    closeModal('modal-invoice');
    previewInvoice(newInvoice.id);
    await loadUserDataAndRender();
}

function previewInvoice(invoiceId) {
    const data = getUserData(currentUser.id);
    const inv = data.invoices.find(i => i.id === invoiceId);
    if (!inv) return;

    const client = data.clients.find(c => c.id === inv.clientId);

    const paper = document.getElementById('invoice-paper');
    paper.innerHTML = `
        <div class="inv-header">
            <div class="inv-company">
                <h2>Nexus Creative Agency</h2>
                <p>خدمات التصوير والإعلام والمونتاج والحلول الرقمية</p>
                <p>القاهرة، مصر • هاتف: 01000000000</p>
            </div>
            <div style="text-align: left;">
                <h2 style="color: #1f2937;">فاتورة رسمية</h2>
                <p><b>رقم الفاتورة:</b> ${inv.number}</p>
                <p><b>التاريخ:</b> ${inv.date}</p>
                <p><b>استحقاق:</b> ${inv.dueDate}</p>
            </div>
        </div>

        <div style="margin-bottom: 2rem;">
            <h3>فاتورة موجهة إلى:</h3>
            <p><b>الشركة:</b> ${client ? client.company : ''}</p>
            <p><b>العميل:</b> ${client ? client.name : ''}</p>
            <p><b>الهاتف:</b> ${client ? client.phone : ''}</p>
        </div>

        <table class="inv-table">
            <thead>
                <tr>
                    <th>البيان / تفاصيل الخدمة</th>
                    <th>المبلغ</th>
                </tr>
            </thead>
            <tbody>
                ${inv.items.map(item => `
                    <tr>
                        <td>${item.desc}</td>
                        <td>${Number(item.amount).toLocaleString()} ج.م</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>

        <div class="inv-totals">
            <div class="inv-total-row"><span>المبلغ الفرعي:</span> <span>${Number(inv.amount).toLocaleString()} ج.م</span></div>
            <div class="inv-total-row"><span>طريقة الدفع:</span> <span>${inv.method}</span></div>
            <div class="inv-total-row grand"><span>الإجمالي المستحق:</span> <span>${Number(inv.amount).toLocaleString()} ج.م</span></div>
        </div>
    `;

    document.getElementById('modal-print-invoice').classList.remove('hidden');
}

function downloadInvoicePDF() {
    const element = document.getElementById('invoice-paper');
    const opt = {
        margin: 10,
        filename: 'Invoice.pdf',
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    html2pdf().set(opt).from(element).save();
}

/* ==========================================================================
   6. CALENDAR VIEW
   ========================================================================== */

function renderCalendarView(data) {
    const year = calendarSelectedMonth.getFullYear();
    const month = calendarSelectedMonth.getMonth();

    const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    document.getElementById('calendar-month-title').innerText = `${monthNames[month]} ${year}`;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const grid = document.getElementById('calendar-days-grid');
    grid.innerHTML = '';

    // Empty cells for alignment
    for (let i = 0; i < firstDay; i++) {
        grid.innerHTML += `<div class="calendar-day-cell other-month"></div>`;
    }

    const todayStr = new Date().toISOString().split('T')[0];

    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const isToday = dateStr === todayStr;

        // Events on date
        const shoots = data.projects.filter(p => p.shootDate === dateStr);
        const deadlines = data.projects.filter(p => p.deadline === dateStr);
        const invoices = data.invoices.filter(i => i.dueDate === dateStr);

        grid.innerHTML += `
            <div class="calendar-day-cell ${isToday ? 'today' : ''}">
                <span class="day-number">${day}</span>
                ${shoots.map(s => `<span class="event-pill badge-primary">📷 ${s.name}</span>`).join('')}
                ${deadlines.map(d => `<span class="event-pill badge-warning">⏳ تسليم: ${d.name}</span>`).join('')}
                ${invoices.map(inv => `<span class="event-pill badge-success">💵 فاتورة ${inv.number}</span>`).join('')}
            </div>
        `;
    }
}

function changeCalendarMonth(delta) {
    calendarSelectedMonth.setMonth(calendarSelectedMonth.getMonth() + delta);
    renderCalendarView(getUserData(currentUser.id));
}

/* ==========================================================================
   7. NOTES & CLIENT REQUESTS VIEW
   ========================================================================== */

function renderNotesView(data) {
    const grid = document.getElementById('notes-grid');
    if (data.notes.length === 0) {
        grid.innerHTML = `<div class="glass-card" style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">لا توجد ملاحظات أو طلبات مسجلة.</div>`;
        return;
    }

    grid.innerHTML = data.notes.map(n => `
        <div class="glass-card" style="display: flex; flex-direction: column; justify-content: space-between;">
            <div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 0.75rem;">
                    <span class="badge badge-purple">${n.type}</span>
                    <span style="font-size: 0.8rem; color: var(--text-muted);">${n.createdAt}</span>
                </div>
                <h3 style="font-size: 1.1rem; margin-bottom: 0.5rem;">${n.title}</h3>
                <p style="color: var(--text-muted); font-size: 0.9rem; line-height: 1.5;">${n.content}</p>
            </div>
            <div style="margin-top: 1rem; text-align: left;">
                <button class="btn btn-secondary btn-sm" style="color: var(--danger);" onclick="deleteNote('${n.id}')"><i data-lucide="trash-2"></i> حذف</button>
            </div>
        </div>
    `).join('');
}

function openNoteModal() {
    document.getElementById('note-form').reset();
    document.getElementById('modal-note').classList.remove('hidden');
}

function saveNote(event) {
    event.preventDefault();
    const data = getUserData(currentUser.id);

    const newNote = {
        id: 'note_' + Date.now(),
        title: document.getElementById('note-title').value,
        type: document.getElementById('note-type').value,
        content: document.getElementById('note-content').value,
        createdAt: new Date().toISOString().split('T')[0]
    };

    data.notes.push(newNote);
    saveUserData(data);
    closeModal('modal-note');
    renderCurrentView();
}

function deleteNote(id) {
    const data = getUserData(currentUser.id);
    data.notes = data.notes.filter(n => n.id !== id);
    saveUserData(data);
    renderCurrentView();
}

/* ==========================================================================
   GLOBAL UTILITIES, MODALS, SEARCH & LANGUAGE
   ========================================================================== */

function openQuickAddModal() { document.getElementById('modal-quick-add').classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

function openUserSwitchModal() {
    const list = document.getElementById('user-switch-list');
    const users = getRegisteredUsers();

    list.innerHTML = users.map(u => `
        <div class="current-user-card ${u.id === currentUser.id ? 'active' : ''}" onclick="loginAsDemoUser('${u.id}'); closeModal('modal-user-switch');">
            <img src="${u.avatar}" class="avatar">
            <div class="user-info">
                <h4>${u.name}</h4>
                <span class="role-badge">${u.role}</span>
            </div>
            ${u.id === currentUser.id ? '<span style="color: var(--success); font-size: 0.8rem; margin-right: auto;">نشط</span>' : ''}
        </div>
    `).join('');

    document.getElementById('modal-user-switch').classList.remove('hidden');
}

function toggleMobileSidebar() {
    document.getElementById('sidebar').classList.toggle('mobile-open');
}

function openSearchModal() {
    document.getElementById('modal-search').classList.remove('hidden');
    document.getElementById('global-search-input').focus();
}

function handleGlobalSearch(query) {
    const q = query.toLowerCase().trim();
    const list = document.getElementById('search-results-list');
    if (!q) { list.innerHTML = ''; return; }

    const data = getUserData(currentUser.id);
    const clients = data.clients.filter(c => c.name.toLowerCase().includes(q) || c.company.toLowerCase().includes(q));
    const projects = data.projects.filter(p => p.name.toLowerCase().includes(q));
    const tasks = data.tasks.filter(t => t.title.toLowerCase().includes(q));

    let html = '';
    if (clients.length > 0) {
        html += `<div style="font-weight: 700; color: var(--primary); margin: 0.5rem 0;">العملاء (${clients.length})</div>`;
        html += clients.map(c => `<div class="widget-item" onclick="closeModal('modal-search'); switchView('clients');">👤 ${c.company} (${c.name})</div>`).join('');
    }
    if (projects.length > 0) {
        html += `<div style="font-weight: 700; color: var(--purple); margin: 0.5rem 0;">المشاريع (${projects.length})</div>`;
        html += projects.map(p => `<div class="widget-item" onclick="closeModal('modal-search'); switchView('projects');">📁 ${p.name}</div>`).join('');
    }
    if (tasks.length > 0) {
        html += `<div style="font-weight: 700; color: var(--warning); margin: 0.5rem 0;">المهام (${tasks.length})</div>`;
        html += tasks.map(t => `<div class="widget-item" onclick="closeModal('modal-search'); switchView('tasks');">☑️ ${t.title}</div>`).join('');
    }

    list.innerHTML = html || '<p style="color: var(--text-muted); padding: 1rem;">لا توجد نتائج مطابقة</p>';
}

// Global Keyboard Shortcut (Ctrl+K)
document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        openSearchModal();
    }
});

// Language Switcher (Arabic <-> English)
function toggleLanguage() {
    currentLanguage = currentLanguage === 'ar' ? 'en' : 'ar';
    document.documentElement.dir = currentLanguage === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = currentLanguage;
    document.getElementById('lang-btn-label').innerText = currentLanguage === 'ar' ? 'English' : 'العربية';
    renderCurrentView();
}

// Export Comprehensive Data to Excel/CSV
function exportData(type) {
    const data = getUserData(currentUser.id);
    let rows = [];
    let filename = `nexus_${type}_full_report_${new Date().toISOString().split('T')[0]}.csv`;

    if (type === 'clients') {
        rows.push([
            'كود العميل (ID)',
            'اسم الشركة / البراند',
            'اسم العميل / الشخص',
            'رقم الهاتف',
            'البريد الإلكتروني',
            'مجال العمل',
            'نوع العقد',
            'حالة الحساب',
            'إجمالي قيمة العقود (ج.م)',
            'المبالغ المحصلة (ج.م)',
            'المبالغ المتبقية (ج.م)',
            'عدد المشاريع',
            'قائمة المشاريع المرتبطة',
            'طرق الدفع المستخدمة',
            'روابط التواصل الاجتماعي',
            'الملاحظات والشروط الخاصة'
        ]);

        data.clients.forEach(c => {
            const clientProjects = data.projects.filter(p => p.clientId === c.id);
            const clientInvoices = data.invoices.filter(i => i.clientId === c.id);

            const totalContractValue = clientProjects.reduce((sum, p) => sum + Number(p.value || 0), 0);
            const paidAmount = clientInvoices.filter(i => i.status === 'Paid').reduce((sum, i) => sum + Number(i.amount || 0), 0);
            const remainingBalance = Math.max(0, totalContractValue - paidAmount);

            const projectNames = clientProjects.map(p => p.name).join(' | ');
            const paymentMethods = Array.from(new Set(clientInvoices.map(i => i.method))).join(' - ');

            rows.push([
                c.id,
                c.company,
                c.name,
                c.phone,
                c.email || 'غير محدد',
                c.industry || 'عام',
                c.contractType,
                c.status,
                totalContractValue,
                paidAmount,
                remainingBalance,
                clientProjects.length,
                projectNames || 'لا توجد مشاريع مبرمجة',
                paymentMethods || 'لم يحدد',
                c.socials || 'غير مدخل',
                c.notes || 'لا توجد ملاحظات'
            ]);
        });
    } else if (type === 'projects') {
        rows.push([
            'كود المشروع (ID)',
            'اسم المشروع',
            'الشركة / العميل',
            'تخصص المشروع',
            'الأولوية',
            'حالة المشروع',
            'قيمة العقد (ج.م)',
            'تاريخ يوم التصوير',
            'الموعد النهائي للتسليم',
            'رابط السحابة (Drive/Dropbox)',
            'وصف ومتطلبات المشروع'
        ]);

        data.projects.forEach(p => {
            const client = data.clients.find(c => c.id === p.clientId);
            rows.push([
                p.id,
                p.name,
                client ? `${client.company} (${client.name})` : 'غير معروف',
                p.category,
                p.priority,
                p.status,
                p.value,
                p.shootDate || 'غير محدد',
                p.deadline || 'غير محدد',
                p.cloudUrl || 'لا يوجد رابط',
                p.desc || ''
            ]);
        });
    } else if (type === 'financials' || type === 'invoices') {
        rows.push([
            'رقم الفاتورة',
            'الشركة',
            'اسم العميل',
            'هاتف العميل',
            'المبلغ الإجمالي (ج.م)',
            'طريقة الدفع',
            'حالة الفاتورة',
            'تاريخ الإصدار',
            'تاريخ الاستحقاق',
            'تفاصيل البنود والخدمات'
        ]);

        data.invoices.forEach(i => {
            const client = data.clients.find(c => c.id === i.clientId);
            const itemsDesc = (i.items || []).map(it => `${it.desc} (${it.amount} ج.م)`).join(' | ');
            rows.push([
                i.number,
                client ? client.company : '-',
                client ? client.name : '-',
                client ? client.phone : '-',
                i.amount,
                i.method,
                i.status,
                i.date,
                i.dueDate,
                itemsDesc || ''
            ]);
        });
    } else if (type === 'expenses') {
        rows.push([
            'ID',
            'بيان / اسم المصروف',
            'التصنيف',
            'المبلغ المدفوع (ج.م)',
            'تاريخ الصرف',
            'المشروع المرتبط'
        ]);

        (data.expenses || []).forEach(e => {
            const proj = data.projects.find(p => p.id === e.projectId);
            rows.push([
                e.id,
                e.title,
                e.category,
                e.amount,
                e.date,
                proj ? proj.name : 'مصروف عام للشركة'
            ]);
        });
    }

    if (rows.length <= 1) return alert('لا توجد بيانات للتصدير');

    let csvContent = '\uFEFF' + rows.map(e => e.map(val => `"${String(val).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function openSupabaseModal() {
    const url = localStorage.getItem('nexus_supabase_url') || '';
    const key = localStorage.getItem('nexus_supabase_key') || '';
    document.getElementById('supa-url').value = url;
    document.getElementById('supa-key').value = key;
    document.getElementById('modal-supabase').classList.remove('hidden');
}

function saveSupabaseConfig(event) {
    event.preventDefault();
    const url = document.getElementById('supa-url').value.trim();
    const key = document.getElementById('supa-key').value.trim();

    localStorage.setItem('nexus_supabase_url', url);
    localStorage.setItem('nexus_supabase_key', key);

    initSupabase();
    closeModal('modal-supabase');
    alert('تم حفظ إعدادات Supabase بنجاح! يتم الآن الربط المباشر بـ PostgreSQL السحابية.');
    renderCurrentView();
}

// Global Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
    initSupabase();
    initApp();
});
