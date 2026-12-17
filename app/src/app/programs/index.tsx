import { Fragment } from 'react';
import { Stack, useRouter } from 'expo-router';
import { Card, Divider, Row, Screen, Sub } from '../../components/ui';
import { useT } from '../../i18n';
import { PROGRAMS, programOf } from '../../lib/social';
import { useSession } from '../../lib/session';
import { useTheme } from '../../theme';

export default function Programs() {
  const t = useTheme();
  const tr = useT();
  const router = useRouter();
  const active = programOf(useSession().user)?.key;
  return (
    <Screen>
      <Stack.Screen options={{ title: tr('screen.programs') }} />
      <Card>
        {PROGRAMS.map((p, i) => (
          <Fragment key={p.key}>
            {i ? <Divider /> : null}
            <Row icon={p.icon as never} color={active === p.key ? t.mint : t.violet} title={tr(`prog.${p.key}.title` as never)}
              sub={`${tr('prog.days', { n: p.days })} · ${tr(`prog.${p.key}.desc` as never)}`}
              right={active === p.key ? <Sub>{tr('prog.active')}</Sub> : undefined}
              onPress={() => router.push({ pathname: '/programs/[key]', params: { key: p.key } })} />
          </Fragment>
        ))}
      </Card>
      <Sub>{tr('prog.tipsNote')}</Sub>
    </Screen>
  );
}
