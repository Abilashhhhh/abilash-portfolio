export const PROJECTS = [
  {
    id: 'booktix',
    code: '01',
    status: 'LIVE DEPLOYMENT',
    title: 'BookTix — Event Management & Ticketing',
    shortTitle: 'BOOKTIX',
    subtitle: 'Full-Stack Event Discovery & Booking Platform',
    summary:
      'End-to-end event management and ticket booking web application enabling users to browse events by category or city, filter schedules, and reserve tickets online with an admin management workflow.',
    stack: ['React.js', 'Vite', 'HTML5 / CSS3', 'Python Flask', 'MySQL'],
    bullets: [
      'Component-based React frontend featuring event search, category pills (Music, Technology, Sports, Business, Arts, Food), and multi-filter discovery.',
      'Flask REST backend with structured database models, routes, and MySQL persistence for events, organizers, and bookings.',
      'User authentication, ticket reservation flow, and admin console architecture designed for clean client-server separation.'
    ],
    note:
      'Note: The live frontend bundle on Render is online; connecting/seeding the backend API service populates live event listings.',
    liveUrl: 'https://bookticket-frontend.onrender.com',
    repoUrl: 'https://github.com/Abilashhhhh/bookticket',
    accent: '#D8B48C',
    secondary: '#F97316'
  },
  {
    id: 'agrosmart',
    code: '02',
    status: 'IN PROGRESS // COMING SOON',
    title: 'AgroSmart AI — Smart Agriculture Assistant',
    shortTitle: 'AGROSMART AI',
    subtitle: 'ML Crop Recommendation & Leaf Disease Intelligence',
    summary:
      'AI-powered agriculture assistant currently under active development to help farmers diagnose rice leaf diseases, evaluate soil conditions, and receive actionable crop and weather guidance.',
    stack: ['Python', 'Flask', 'TensorFlow', 'Scikit-learn', 'SQLite', 'HTML/CSS/JS'],
    bullets: [
      'Rice leaf disease detection pipeline powered by TensorFlow image classification.',
      'Soil analysis module using Random Forest to recommend optimal crops from soil & environmental metrics.',
      'Treatment recommendations and weather advisory integration backed by Flask + SQLite.'
    ],
    note:
      'Status: Currently in progress — core ML architecture and Flask integration are being finalized before public deployment.',
    liveUrl: null,
    repoUrl: null,
    accent: '#9AE6B4',
    secondary: '#D8B48C'
  },
  {
    id: 'hotel-web',
    code: '03',
    status: 'SHIPPED // GITHUB',
    title: 'Hotel Booking Web — Hospitality Flow',
    shortTitle: 'HOTEL WEB',
    subtitle: 'Multi-Page Room Search & Reservation UI',
    summary:
      'Responsive hospitality reservation web application guiding guests seamlessly from room discovery through guest details, payment UI, and booking confirmation.',
    stack: ['HTML5', 'CSS3', 'JavaScript', 'Responsive UI'],
    bullets: [
      'Complete multi-step user journey: home landing, search filters, guest details capture, payment interface, and confirmation view.',
      'Dedicated login flow and modular CSS/JS structure for fast, dependency-free loading.',
      'Focused on clarity, form usability, and intuitive reservation progression.'
    ],
    note: 'Available as open-source frontend architecture on GitHub.',
    liveUrl: null,
    repoUrl: 'https://github.com/Abilashhhhh/hotel-web',
    accent: '#B8DCFF',
    secondary: '#D8B48C'
  },
  {
    id: 'orvionar',
    code: '04',
    status: 'INTERNSHIP · 2026',
    title: 'Orvionar Tech — Full Stack Systems',
    shortTitle: 'ORVIONAR LAB',
    subtitle: 'Production APIs, Auth & Database Engineering',
    summary:
      'Full Stack Development internship deliverables covering modular React UI features, Express/Node REST APIs, authentication workflows, and collaborative Git engineering.',
    stack: ['React.js', 'Node.js', 'Express.js', 'MongoDB', 'MySQL', 'Git / GitHub'],
    bullets: [
      'Translated product requirements into responsive React UI components with clean state management.',
      'Engineered RESTful APIs in Node.js & Express.js backed by MongoDB and MySQL CRUD schemas.',
      'Implemented route authentication & authorization workflows, debugging, and mentored Git code reviews.'
    ],
    note: 'Completed May 2026 – August 2026 · Certified in Full Stack Development.',
    liveUrl: null,
    repoUrl: 'https://github.com/Abilashhhhh',
    accent: '#FFE27A',
    secondary: '#B8DCFF'
  }
];
