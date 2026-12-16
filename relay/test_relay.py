"""python3 -m unittest relay.test_relay -v (no external network connections)."""
import asyncio
import json
import unittest
from unittest.mock import patch

from websockets.asyncio.client import connect

if __package__:
    from . import server as relay
else:
    import server as relay


class BudgetTests(unittest.TestCase):
    def test_mobile_burst_and_sustained_count(self):
        with patch.object(relay, "monotonic", return_value=0.0) as clock:
            budget = relay.TrafficBudget()
            for _ in range(128):
                self.assertTrue(budget.take(2048))
            self.assertFalse(budget.take(2048))
            # A burst is bounded even after a long idle period. Refill
            # 64 updates/second continuously, including across seconds.
            for tick in range(1, 641):
                clock.return_value = tick / 64
                self.assertTrue(budget.take(2048))
                self.assertFalse(budget.take(2048))
            clock.return_value += 600
            for _ in range(128):
                self.assertTrue(budget.take(2048))
            self.assertFalse(budget.take(2048))

    def test_limits_apply_independently_in_bytes(self):
        with patch.object(relay, "monotonic", return_value=0.0) as clock:
            budget = relay.TrafficBudget()
            for _ in range(48):
                self.assertTrue(budget.take(131072))
            self.assertFalse(budget.take(1))
            for tick in range(1, 321):
                clock.return_value = tick / 32
                self.assertTrue(budget.take(131072))
                self.assertFalse(budget.take(1))


class Socket:
    def __init__(self):
        self.state = relay.State.OPEN
        self.sent = []
        self.timeout_on = None

    async def send(self, payload):
        message = json.loads(payload)
        if self.timeout_on == "*" or (self.timeout_on and message["event"] == self.timeout_on):
            raise TimeoutError()
        self.sent.append(message)

    async def close(self):
        self.state = relay.State.CLOSED


class RecoveryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.a, self.b = Socket(), Socket()
        self.room = relay.Room({}, "12345678", self.a)
        self.room.schedule(relay.WAIT_SECONDS)
        await self.room.attach(self.b, "guest", None)
        for role, ws in self.room.sockets.items():
            await self.room.dispatch(role, ws, '["hello",2,["UT/2.0/5",null,null]]')
        self.assertEqual(len(self.room.tickets), 2)

    async def asyncTearDown(self):
        await self.room.end()

    async def sync(self, host, guest):
        ack = json.dumps({"action": "sync", "id": self.room.generation})
        await self.room.dispatch("guest", guest, ack)
        await self.room.dispatch("host", host, ack)

    async def test_stalled_destination_then_stale_disconnect(self):
        self.b.timeout_on = "*"
        await self.room.dispatch("host", self.a, '["frame",3,{},1]')
        self.assertEqual(self.a.sent[-1]["event"], "reconnecting")
        self.assertIsNone(self.room.sockets["guest"])
        deadline = self.room.deadline
        self.assertTrue(relay.monotonic() < deadline <= relay.monotonic() + 30)
        replacement = Socket()
        budget = self.room.traffic["guest"]
        await self.room.attach(replacement, "guest", self.room.tickets["guest"])
        await self.room.depart("guest", self.b)
        self.assertIs(self.room.traffic["guest"], budget)
        self.assertIs(self.room.sockets["guest"], replacement)
        self.assertEqual(self.room.deadline, deadline)
        await self.sync(self.a, replacement)
        for ws in (self.a, replacement):
            self.assertEqual(ws.sent[-1], {"event": "resumed"})
        self.assertEqual(self.room.deadline, 0)
        await self.room.dispatch("host", self.a, '["frame",4,{},1]')
        self.assertEqual(replacement.sent[-1][0], "frame")

    async def test_second_drop_before_both_resume_writes(self):
        await self.room.depart("guest", self.b)
        deadline = self.room.deadline
        guest = Socket()
        await self.room.attach(guest, "guest", self.room.tickets["guest"])
        guest.timeout_on = "resumed"
        await self.sync(self.a, guest)
        self.assertIs(self.room.sockets["host"], self.a)
        self.assertEqual(self.a.sent[-1]["event"], "reconnecting")
        self.assertFalse(self.room.ack)
        self.assertEqual(self.room.deadline, deadline)
        replacement = Socket()
        await self.room.attach(replacement, "guest", self.room.tickets["guest"])
        self.assertEqual(self.room.deadline, deadline)
        await self.sync(self.a, replacement)
        self.assertEqual(self.room.deadline, 0)
        self.assertEqual(self.a.sent[-1], {"event": "resumed"})


class LocalTransportTests(unittest.IsolatedAsyncioTestCase):
    async def test_buffered_frames_on_loopback(self):
        # 3.6 s at the game's ordinary 20 Hz. A single catch-up flush used
        # to trip close 1008 before the receiver saw the full sequence.
        instance = relay.Relay()
        async with instance.listen("127.0.0.1", 0) as app:
            url = f"ws://127.0.0.1:{app.sockets[0].getsockname()[1]}/room"
            async with connect(url, proxy=None) as host, connect(url, proxy=None) as guest:
                await host.send('{"action":"create","version":1}')
                code = json.loads(await host.recv())["code"]
                await guest.send(json.dumps({"action": "join", "version": 1, "code": code}))
                for ws in (host, guest):
                    self.assertEqual(json.loads(await ws.recv())["event"], "connected")
                for i in range(72):
                    await host.send(json.dumps(["frame", i + 1, {"sample": "x"*1500}, 1]))
                async with asyncio.timeout(5):
                    for i in range(72):
                        self.assertEqual(json.loads(await guest.recv())[1], i + 1)
                    await guest.send('["ping",1,null,1]')
                    self.assertEqual(json.loads(await host.recv())[0], "ping")


if __name__ == "__main__":
    unittest.main()
