import { createRouter, createWebHashHistory } from 'vue-router'

import HomeView from '@/views/HomeView.vue'

export const router = createRouter({
  // Hash history keeps deep links working inside the WebView2 virtual host.
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView,
      meta: { title: 'Home' },
    },
    {
      path: '/search',
      name: 'search',
      component: () => import('@/views/SearchView.vue'),
      meta: { title: 'Search' },
    },
    {
      path: '/library',
      name: 'library',
      component: () => import('@/views/LibraryView.vue'),
      meta: { title: 'Library' },
    },
    {
      path: '/liked',
      name: 'liked',
      component: () => import('@/views/LikedView.vue'),
      meta: { title: 'Liked Songs' },
    },
    {
      path: '/listening',
      name: 'listening',
      component: () => import('@/views/ListeningView.vue'),
      meta: { title: 'Your listening' },
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('@/views/SettingsView.vue'),
      meta: { title: 'Settings' },
    },
    {
      path: '/help',
      name: 'help',
      component: () => import('@/views/HelpView.vue'),
      meta: { title: 'Help' },
    },
    {
      path: '/playlist/:id',
      name: 'playlist',
      component: () => import('@/views/PlaylistView.vue'),
      props: true,
      meta: { title: 'Playlist' },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/',
    },
  ],
})
