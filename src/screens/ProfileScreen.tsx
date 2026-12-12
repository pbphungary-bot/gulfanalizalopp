import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { ProfileForm } from '../components/ProfileForm';
import { Body, Button, Card, H2, Screen } from '../components/ui';
import { buildBackup, restoreBackup } from '../db/backup';
import { getProfile, saveProfile, shotsByRound } from '../db';
import { diagnose } from '../domain/coach';
import { useLoad } from '../useLoad';
import { backupCounts, checkBackup } from '../domain/backup';
import type { Profile } from '../domain/types';
import { useI18n } from '../i18n';

const MAX_BYTES = 50 * 1024 * 1024;

/** Edit the one shared profile, and save or restore a backup of everything on the device. */
export function ProfileScreen({ profile, onChanged }: { profile: Profile; onChanged: (p: Profile | null) => void }) {
  const { t, num, system } = useI18n();
  const { data: ranking } = useLoad(async () => {
    const rounds = await shotsByRound(10);
    const d = diagnose(rounds.map((r) => r.shots), system);
    return d.roundsAnalyzed ? { n: d.roundsAnalyzed, list: (['tee', 'approach', 'short', 'putting'] as const).map((c) => ({ c, v: d.avgPerRound[c] })).sort((a, b) => a.v - b.v) } : null;
  });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const exportBackup = async () => {
    setMsg(''); setBusy(true);
    try {
      const file = await buildBackup();
      const day = file.createdAt.slice(0, 10);
      const f = new File(Paths.cache, `golf-backup-${day}.json`);
      if (f.exists) f.delete();
      f.create();
      f.write(JSON.stringify(file));
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: 'application/json', dialogTitle: t('bak.shareTitle') });
      else setMsg(t('bak.noShare'));
    } catch (e) {
      console.warn('backup failed', e);
      setMsg(t('bak.exportFail'));
    } finally {
      setBusy(false);
    }
  };

  const importBackup = async () => {
    setMsg('');
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (asset.size && asset.size > MAX_BYTES) { setMsg(t('bak.big')); return; }
      const check = checkBackup(await new File(asset.uri).text());
      if (!check.ok) { setMsg(t(`bak.err.${check.reason}`)); return; }
      const n = backupCounts(check.file);
      Alert.alert(t('bak.confirmTitle'), t('bak.confirmBody', { rounds: n.rounds, shots: n.shots, courses: n.courses, sessions: n.sessions }), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('bak.restore'), style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await restoreBackup(check.file);
              onChanged(await getProfile());
              setMsg(t('bak.restored'));
            } catch (e) {
              console.warn('restore failed', e);
              setMsg(t('bak.restoreFail'));
            } finally {
              setBusy(false);
            }
          },
        },
      ]);
    } catch (e) {
      console.warn('backup read failed', e);
      setMsg(t('bak.readFail'));
    }
  };

  return (
    <Screen>
      <Card>
        <H2>{t('prof.live')}</H2>
        {ranking ? (
          <>
            {ranking.list.map((r, i) => (
              <Body key={r.c}>{i + 1}. {t(`sg.${r.c}`)}: {r.v > 0 ? '+' : ''}{num(r.v, 1)}</Body>
            ))}
            <Body muted>{t('prof.liveNote', { n: ranking.n })}</Body>
          </>
        ) : (
          <Body muted>{t('prof.liveNone')}</Body>
        )}
      </Card>
      <ProfileForm
        initial={profile}
        submitLabel={t('prof.save')}
        onSubmit={async (p) => {
          await saveProfile(p);
          onChanged(p);
          setMsg(t('prof.saved'));
        }}
      />
      <Card>
        <H2>{t('bak.title')}</H2>
        <Body muted>{t('bak.intro')}</Body>
        <Button label={t('bak.export')} onPress={exportBackup} disabled={busy} />
        <Button label={t('bak.import')} variant="secondary" onPress={importBackup} disabled={busy} />
        {!!msg && <Body>{msg}</Body>}
      </Card>
    </Screen>
  );
}
