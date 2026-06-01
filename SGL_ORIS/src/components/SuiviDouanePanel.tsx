import type { ComponentProps } from 'react';
import SuiviDouanePanelBase from '../../../src/components/SuiviDouanePanel';
import '../../../src/components/SuiviDouanePanel.css';
import { supabase } from '../lib/supabase';
import type { SuiviDouaneStored } from '../../../src/data/suiviDouaneFields';

type BaseProps = ComponentProps<typeof SuiviDouanePanelBase>;

export default function SuiviDouanePanel(props: Omit<BaseProps, 'onPersist'>) {
  return (
    <SuiviDouanePanelBase
      {...props}
      onPersist={async (dossierId, payload: SuiviDouaneStored) => {
        const { error } = await supabase
          .from('dossier')
          .update({ suivi_douane: JSON.stringify(payload) })
          .eq('ID', dossierId);
        if (error) throw error;
      }}
    />
  );
}
