import { describe, expect, test } from '@jest/globals';

const websocket = require('websocket-driver');

const request = {
    method: 'GET',
    url: '/',
    headers: {
        host: 'localhost',
        connection: 'Upgrade',
        upgrade: 'websocket',
        origin: 'http://localhost',
    },
};

describe('websocket-driver security compatibility', () => {
    test.each([
        {},
        {
            'sec-websocket-key1': '4 @1  46546xW%0l 1 5',
            'sec-websocket-key2': '12998 5 Y3 1  .P00',
        },
    ])('rejects legacy draft handshakes by default (%j)', (headers) => {
        const driver = websocket.http({
            ...request,
            headers: { ...request.headers, ...headers },
        });
        const errors: Error[] = [];
        driver.on('error', (error: Error) => errors.push(error));

        expect(driver.start()).toBe(false);
        expect(errors).toHaveLength(1);
        expect(driver.readyState).toBe(3);
    });

    test.each([false, true])(
        'handles the GHSA-v36f-rjg3-3v46 frame without corruption (prior message: %s)',
        (priorMessage) => {
            const driver = websocket.http(request, { allowDrafts: true });
            const messages: string[] = [];
            driver.on('message', (message: { data: string }) => messages.push(message.data));

            expect(driver.start()).toBe(true);
            if (priorMessage) {
                driver.parse(Buffer.from([0x00, 0x48, 0x69, 0xff]));
            }

            expect(() => driver.parse(Buffer.from([0x80, 0x01, 0xff]))).not.toThrow();
            expect(messages).toEqual(priorMessage ? ['Hi'] : []);
        }
    );

    test('continues to accept modern WebSocket handshakes', () => {
        const driver = websocket.http({
            ...request,
            headers: {
                ...request.headers,
                'sec-websocket-version': '13',
                'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==',
            },
        });

        expect(driver.start()).toBe(true);
        expect(driver.readyState).toBe(1);
    });
});
