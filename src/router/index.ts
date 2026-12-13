import { createRouter, createWebHashHistory } from 'vue-router'
import DashboardView from '../views/DashboardView.vue'

const router = createRouter({
  // Wir nutzen WebHashHistory, damit native Vor/Zurück-Tasten (Maus/Tastatur) in Tauri funktionieren
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'dashboard',
      meta: { title: 'Dashboard' },
      component: DashboardView,
    },
    {
      path: '/todos',
      name: 'todos',
      meta: { title: 'Todos' },
      component: () => import('../views/TodosView.vue'),
    },
    {
      path: '/projects',
      name: 'projects',
      meta: { title: 'Projekte' },
      component: () => import('../views/ProjectsView.vue'),
    },
    {
      path: '/activities',
      name: 'activities',
      meta: { title: 'Tätigkeiten' },
      component: () => import('../views/ActivitiesView.vue'),
    },
    {
      path: '/folders',
      redirect: '/projects',
    },
    {
      path: '/tasks',
      redirect: '/activities',
    },
    {
      path: '/tags',
      name: 'tags',
      meta: { title: 'Tags' },
      component: () => import('../views/TagsView.vue'),
    },
    {
      path: '/reporting',
      name: 'reporting',
      meta: { title: 'Reporting' },
      component: () => import('../views/ReportingView.vue'),
    },
    {
      path: '/graphing',
      name: 'graphing',
      meta: { title: 'Graphing' },
      component: () => import('../views/GraphingView.vue'),
    },
    {
      path: '/settings',
      name: 'settings',
      meta: { title: 'Einstellungen' },
      component: () => import('../views/SettingsView.vue'),
    },
    {
      path: '/meetings',
      name: 'meetings',
      meta: { title: 'Meetings' },
      component: () => import('../views/MeetingsView.vue'),
    },
  ],
})

export default router
