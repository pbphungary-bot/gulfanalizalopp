import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, Text, View } from 'react-native';
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';
import { useI18n } from '../i18n';
import { useTheme } from '../theme';

export interface SceneApi { THREE: typeof THREE; content: THREE.Group }
/** A text tag pinned to a point in the scene; it follows the point as the view turns. */
export interface SceneLabel { at: [number, number, number]; text: string }

interface Props {
  height: number;
  background: string;
  /** Distance of the camera from `target`. */
  radius: number;
  target?: [number, number, number];
  /** Start view in degrees: azimuth 0 looks from the front (+z); elevation 90 looks straight down. */
  azimuth?: number;
  elevation?: number;
  /** Fills `content` (the group that is cleared and rebuilt whenever `buildKey` changes). */
  build: (api: SceneApi) => void;
  buildKey: string;
  /** Called every frame with seconds since the last one, for animation. */
  onFrame?: (dt: number) => void;
  label: string;
  labels?: SceneLabel[];
}

const rad = (d: number) => (d * Math.PI) / 180;

function clear(group: THREE.Group) {
  for (const child of [...group.children]) {
    group.remove(child);
    child.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
  }
}

/** A small three.js view on an expo-gl surface. Drag to turn it. Nothing is loaded from the network. */
export function GLScene({ height, background, radius, target = [0, 0, 0], azimuth = 0, elevation = 50, build, buildKey, onFrame, label, labels }: Props) {
  const { t } = useI18n();
  const { c } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const [tags, setTags] = useState<{ x: number; y: number; text: string; show: boolean }[]>([]);
  const size = useRef({ w: 1, h: 1 });
  const view = useRef({ az: rad(azimuth), el: rad(elevation) });
  const start = useRef({ az: 0, el: 0 });
  const live = useRef({ build, onFrame, labels });
  live.current = { build, onFrame, labels };
  const content = useRef<THREE.Group | null>(null);
  const alive = useRef(true);

  useEffect(() => () => { alive.current = false; }, []);

  // Rebuild only the contents when the data changes; the GL context and the loop stay.
  useEffect(() => {
    if (!content.current) return;
    clear(content.current);
    live.current.build({ THREE, content: content.current });
  }, [buildKey]);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => { start.current = { az: view.current.az, el: view.current.el }; },
      onPanResponderMove: (_e, g) => {
        view.current.az = start.current.az - g.dx * 0.01;
        view.current.el = Math.min(rad(88), Math.max(rad(8), start.current.el + g.dy * 0.01));
      },
    }),
  ).current;

  const onContextCreate = (gl: ExpoWebGLRenderingContext) => {
    try {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const canvas = {
        width: w, height: h, clientWidth: w, clientHeight: h, style: {},
        addEventListener: () => {}, removeEventListener: () => {}, getContext: () => gl,
      } as unknown as HTMLCanvasElement;
      // expo-gl's context is WebGL 2 underneath but is an instance of the global WebGLRenderingContext, which three.js
      // (r163 and later) reads as "WebGL 1" and refuses. Hide that global while the renderer is created, then put it back.
      const g = globalThis as { WebGLRenderingContext?: unknown };
      const saved = g.WebGLRenderingContext;
      g.WebGLRenderingContext = undefined;
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, context: gl as unknown as WebGL2RenderingContext, antialias: true });
      } finally {
        g.WebGLRenderingContext = saved;
      }
      renderer.setSize(w, h, false);
      renderer.setClearColor(background, 1);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
      scene.add(new THREE.AmbientLight(0xffffff, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 1.6);
      sun.position.set(4, 10, 6);
      scene.add(sun);
      const group = new THREE.Group();
      scene.add(group);
      content.current = group;
      live.current.build({ THREE, content: group });

      let last = Date.now();
      let lastTags = 0;
      const v = new THREE.Vector3();
      const loop = () => {
        if (!alive.current) { renderer.dispose(); return; }
        requestAnimationFrame(loop);
        const now = Date.now();
        live.current.onFrame?.(Math.min(0.1, (now - last) / 1000));
        last = now;
        const { az, el } = view.current;
        camera.position.set(
          target[0] + radius * Math.cos(el) * Math.sin(az),
          target[1] + radius * Math.sin(el),
          target[2] + radius * Math.cos(el) * Math.cos(az),
        );
        camera.lookAt(target[0], target[1], target[2]);
        renderer.render(scene, camera);
        gl.endFrameEXP();
        // pin the text tags to their points about 12 times a second
        const pins = live.current.labels;
        if (pins?.length && now - lastTags > 80) {
          lastTags = now;
          setTags(pins.map((p) => {
            v.set(p.at[0], p.at[1], p.at[2]).project(camera);
            return { x: (v.x * 0.5 + 0.5) * size.current.w, y: (-v.y * 0.5 + 0.5) * size.current.h, text: p.text, show: v.z < 1 };
          }));
        }
      };
      loop();
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e));
    }
  };

  if (failed) {
    return (
      <View style={{ height, borderRadius: 12, backgroundColor: background, alignItems: 'center', justifyContent: 'center', padding: 12 }}>
        <Text style={{ color: '#FFFFFF', textAlign: 'center' }}>{t('view3d.error')}</Text>
        {/* The technical reason, so a failure on a device can be reported and fixed. */}
        <Text style={{ color: '#9AA4B2', textAlign: 'center', fontSize: 11, marginTop: 8 }} selectable>{failed.slice(0, 300)}</Text>
      </View>
    );
  }
  return (
    <View>
      <View
        accessible accessibilityLabel={label}
        onLayout={(e) => { size.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
        style={{ height, borderRadius: 12, overflow: 'hidden', backgroundColor: background }} {...pan.panHandlers}
      >
        <GLView style={{ flex: 1 }} onContextCreate={onContextCreate} />
        {tags.map((g, k) => g.show && (
          <View key={k} pointerEvents="none" style={{ position: 'absolute', left: Math.min(Math.max(g.x - 100, 0), Math.max(0, size.current.w - 200)), top: g.y - 10, width: 200, alignItems: 'center' }}>
            <Text style={{ backgroundColor: 'rgba(8,20,14,0.78)', color: '#FFFFFF', fontSize: 11, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' }}>{g.text}</Text>
          </View>
        ))}
      </View>
      <Text style={{ color: c.muted, fontSize: 12, marginTop: 4 }}>{t('view3d.hint')}</Text>
    </View>
  );
}
