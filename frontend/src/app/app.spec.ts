import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { STATUS_LABEL, toLocalInput } from './shared/ui';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('cria o componente raiz', () => {
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });
});

describe('shared/ui', () => {
  it('tem rótulo em português para todo status', () => {
    expect(Object.keys(STATUS_LABEL)).toHaveLength(6);
    expect(STATUS_LABEL.EN_ROUTE).toBe('Em deslocamento');
  });

  it('converte ISO para datetime-local no fuso local', () => {
    const iso = '2026-12-13T15:30:00.000Z';
    const local = toLocalInput(iso);
    expect(new Date(local).toISOString()).toBe(iso);
  });
});
