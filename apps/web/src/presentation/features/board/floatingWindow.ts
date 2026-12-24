interface DocumentPictureInPictureApi {
  requestWindow: (options?: {
    width?: number;
    height?: number;
  }) => Promise<Window>;
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPictureInPictureApi;
  }
}

function copyStylesToWindow(targetWindow: Window) {
  const sourceSheets = Array.from(document.styleSheets);
  for (const sheet of sourceSheets) {
    try {
      const cssRules = Array.from(sheet.cssRules)
        .map((rule) => rule.cssText)
        .join('\n');
      const styleEl = targetWindow.document.createElement('style');
      styleEl.textContent = cssRules;
      targetWindow.document.head.appendChild(styleEl);
    } catch {
      if (sheet.href) {
        const linkEl = targetWindow.document.createElement('link');
        linkEl.rel = 'stylesheet';
        linkEl.href = sheet.href;
        targetWindow.document.head.appendChild(linkEl);
      }
    }
  }

  const activeTheme = document.documentElement.dataset.theme;
  if (activeTheme) {
    targetWindow.document.documentElement.dataset.theme = activeTheme;
  } else {
    delete targetWindow.document.documentElement.dataset.theme;
  }
  targetWindow.document.documentElement.classList.toggle(
    'dark',
    document.documentElement.classList.contains('dark'),
  );
  targetWindow.document.documentElement.style.colorScheme =
    document.documentElement.style.colorScheme;
  targetWindow.document.body.style.margin = '0';
}

export async function openFloatingCardWindow(
  title: string,
): Promise<Window | null> {
  const options = { width: 420, height: 460 };

  if (window.documentPictureInPicture) {
    try {
      const pipWin =
        await window.documentPictureInPicture.requestWindow(options);
      pipWin.document.title = title;
      copyStylesToWindow(pipWin);
      return pipWin;
    } catch {
      // Fall through to standard popup window if PiP request is denied.
    }
  }

  const popup = window.open(
    '',
    `noteboard-float-${Date.now()}`,
    `popup=yes,width=${options.width},height=${options.height}`,
  );
  if (!popup) {
    return null;
  }
  popup.document.title = title;
  copyStylesToWindow(popup);
  return popup;
}
