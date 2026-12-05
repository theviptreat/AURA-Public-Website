import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

export async function createStaticPageRenderer() {
  const vite = await createServer({
    configFile: 'vite.config.js',
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true },
  });

  try {
    const app = await vite.ssrLoadModule('/src/App.jsx');
    const info = await vite.ssrLoadModule('/src/InfoPages.jsx');

    async function render(route, locale) {
      const isHome = route === '/';
      const tree = createElement(Fragment, null,
        createElement(app.Header, { locale, currentPath: route, currentSearch: '', currentHash: '' }),
        isHome
          ? createElement(app.HomePage, { locale })
          : createElement(info.AdditionalPage, { path: route, locale }),
        !isHome && createElement(app.PageNavigation, { locale }),
        createElement(app.Footer, { locale, showFooterAd: isHome }),
      );
      return renderToStaticMarkup(tree);
    }

    return { render, close: () => vite.close() };
  } catch (error) {
    await vite.close();
    throw error;
  }
}
