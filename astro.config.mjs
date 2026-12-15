// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
	// Production origin — powers canonical URLs, og:url and the sitemap.
	site: 'https://bloomconsultinggrp.com',
	adapter: vercel(),
	integrations: [sitemap()],
	server: {
		host: true,
	},
	vite: {
		plugins: [tailwindcss()],
	},
});
