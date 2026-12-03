import { chatAlert, popupOf, POPUP_TEXT_MAX } from '../utils/chat/notify';
import type { ChatState, Conversation, Message } from '../utils/chat/types';

const direct: Conversation = { id: 'pMario', kind: 'direct', name: '', members: [], rev: 0, createdAt: 0, unread: 1 };
const group: Conversation = { id: 'gBanco', kind: 'group', name: 'Banco', members: ['me', 'pMario'], rev: 1, createdAt: 0, unread: 1 };
const msg = (over: Partial<Message> = {}): Message => ({ id: 'm1', conv: 'pMario', from: 'pMario', kind: 'text', text: 'Ciao', at: 5, arrivedAt: 6, ...over });

describe('avvisi dei messaggi (3/12)', () => {
  it('niente se sto guardando proprio quella conversazione con l\u2019app davanti', () => {
    expect(chatAlert(direct, msg(), true, 'pMario')).toEqual({ sound: null, popup: false });
  });

  it('suono e pop-up con l\u2019app su un\u2019altra schermata, in secondo piano o con la conversazione aperta ma dietro', () => {
    expect(chatAlert(direct, msg(), true, null)).toEqual({ sound: 'chat.message', popup: true });
    expect(chatAlert(direct, msg(), true, 'gBanco')).toEqual({ sound: 'chat.message', popup: true });
    expect(chatAlert(direct, msg(), false, 'pMario')).toEqual({ sound: 'chat.message', popup: true });
    expect(chatAlert(group, msg({ conv: 'gBanco' }), false, null)).toEqual({ sound: 'chat.group', popup: true });
  });

  it('le righe di servizio non suonano', () => {
    expect(chatAlert(group, msg({ kind: 'system', from: '' }), false, null)).toEqual({ sound: null, popup: false });
  });

  it('il pop-up porta nome, foto e testo (tagliato se lungo); nei gruppi anche il nome del gruppo', () => {
    const state = { contacts: { pMario: { id: 'pMario', name: 'Mario', addedAt: 0, via: 'team', state: 'ok', photo: 'data:image/jpeg;base64,AA' } } } as unknown as ChatState;
    expect(popupOf(state, direct, msg())).toEqual({ convId: 'pMario', group: '', senderId: 'pMario', senderName: 'Mario', senderPhoto: 'data:image/jpeg;base64,AA', text: 'Ciao', at: 5, faceColor: expect.any(String), faceText: 'M', faceGroup: false });
    const long = popupOf(state, group, msg({ conv: 'gBanco', text: 'x'.repeat(1000) }));
    expect(long.group).toBe('Banco');
    expect(long.text).toHaveLength(POPUP_TEXT_MAX);
  });
});
