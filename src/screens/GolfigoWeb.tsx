import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { Body, Button } from '../components/ui';
import { GOLFIGO_HOME, isGolfigoUrl } from '../domain/golfigoPaste';
import { useI18n } from '../i18n';
import type { RootStackParams } from '../navigation';
import { useTheme } from '../theme';

/**
 * The player logs in to Golfigo in this window, the way they would in a browser, and opens their results. Only when they tap
 * READ THIS PAGE does the app read the visible text of the page and hand it to the import preview. The app never sees or stores the
 * password, reads nothing in the background, and the window keeps no login afterwards (private mode). Only Golfigo pages open here.
 */
/**
 * Runs inside the page when the player taps READ THIS PAGE. It first opens every collapsed section (a phone page has no "open all"),
 * each one only once so nothing is toggled shut again, waits for what loads, then sends the page's visible text back to the app.
 * It touches nothing else and reads nothing before the tap.
 */
const READ_SCRIPT = `(async function () {
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  try {
    for (var pass = 0; pass < 4; pass++) {
      var els = document.querySelectorAll('[aria-expanded="false"], [data-toggle="collapse"], [data-bs-toggle="collapse"], .accordion-button.collapsed, .collapsed');
      var clicked = 0;
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.getAttribute('data-gc-opened') || el.getAttribute('aria-expanded') === 'true') continue;
        el.setAttribute('data-gc-opened', '1');
        try { el.click(); clicked++; } catch (e) {}
      }
      await sleep(clicked ? 1500 : 300);
      if (!clicked) break;
    }
  } catch (e) {}
  window.ReactNativeWebView.postMessage(JSON.stringify({ text: document.body ? document.body.innerText : '' }));
})(); true;`;

export function GolfigoWeb() {
  const { c } = useTheme();
  const { t } = useI18n();
  const nav = useNavigation<NativeStackNavigationProp<RootStackParams>>();
  const ref = useRef<React.ComponentRef<typeof WebView>>(null);
  const [blocked, setBlocked] = useState(false);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const { text } = JSON.parse(e.nativeEvent.data) as { text?: string };
      if (text && text.trim()) nav.replace('ImportRounds', { text });
    } catch {
      // not a message from the reader button
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ padding: 12, gap: 8 }}>
        <Body muted style={{ fontSize: 13 }}>{t('gimp.webHow')}</Body>
        {blocked && <Body style={{ color: c.bad }}>{t('gimp.webBlocked')}</Body>}
        <Button
          label={t('gimp.webRead')}
          onPress={() => ref.current?.injectJavaScript(READ_SCRIPT)}
        />
      </View>
      <WebView
        ref={ref}
        source={{ uri: GOLFIGO_HOME }}
        incognito
        onMessage={onMessage}
        onShouldStartLoadWithRequest={(r) => {
          const ok = r.isTopFrame === false || isGolfigoUrl(r.url);
          setBlocked(!ok);
          return ok;
        }}
        style={{ flex: 1 }}
      />
    </View>
  );
}
