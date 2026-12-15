package it.atelier.ultimoturno;

import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Locale;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.locks.LockSupport;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Pure Java. Only this fixture can select a loopback address. */
public final class TestLanTransport {
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError();
    }
    private static LanTransport.Event event(LanTransport p, String kind) throws Exception {
        long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        while (System.nanoTime() < end) {
            LanTransport.Event e = p.poll();
            if (e == null) { Thread.sleep(5); continue; }
            if (!kind.equals(e.kind)) throw new AssertionError("Expected "+kind+" but got "+e.kind+" "+e.text);
            return e;
        }
        throw new AssertionError("Timed out waiting for "+kind);
    }
    private static String next(LanTransport p, String kind) throws Exception {
        return event(p, kind).text;
    }
    private static String host(LanTransport p) throws Exception {
        return host(p, 2);
    }
    private static String host(LanTransport p, int players) throws Exception {
        check(players == 2 ? p.start(true, null, null) : p.hostSquad(players));
        String json = next(p, "waiting");
        Matcher m = Pattern.compile("\\{\"ip\":\"127\\.0\\.0\\.1\",\"code\":\"([0-9]{8})\"\\}").matcher(json);
        check(m.matches());
        return m.group(1);
    }
    private static void connect(LanTransport a, LanTransport b, String code) throws Exception {
        check(b.start(false, "127.0.0.1", code));
        check("guest".equals(next(b, "connected")));
        check("host".equals(next(a, "connected")));
    }
    private static void squad(LanTransport a, LanTransport.AddressChooser chooser, int port, int players) throws Exception {
        LanTransport[] guests = new LanTransport[players - 1];
        String code = host(a, players);
        check(!a.hostSquad(1) && !a.hostSquad(5) && !a.sendTo(players, "no"));
        try {
            for (int i = 0; i < guests.length; ++i) {
                LanTransport b = guests[i] = new LanTransport(() -> {}, chooser, port);
                check(!a.sendTo(i + 1, "not joined"));
                check(b.start(false, "127.0.0.1", code));
                check("guest".equals(next(b, "connected")));
                LanTransport.Event e = event(a, "connected");
                check(e.seat == i + 1 && e.text.equals("host"));
                check(!a.sendTo(0, "no") && !a.sendTo(-1, "no") && !a.sendTo(players, "no"));
                check(a.sendTo(e.seat, "welcome " + i));
                check(next(b, "data").equals("welcome " + i));
                // Previous guests can still send input during the next pairing.
                check(guests[0].send("ready"));
                check(event(a, "data").seat == 1);
            }
            int[] frame = new int[guests.length];
            for (int f = 0; f < 10; ++f) {
                for (int i = 0; i < guests.length; ++i) {
                    check(guests[i].send(i + ":" + f));
                }
            }
            for (int j = 0; j < 10 * guests.length; ++j) {
                LanTransport.Event e = event(a, "data");
                int idx = e.seat - 1;
                check(e.text.equals(idx + ":" + frame[idx]++));
            }
            for (int i = 0; i < guests.length; ++i) {
                check(frame[i] == 10);
                check(a.sendTo(i + 1, "finish " + i));
            }
            for (int i = 0; i < guests.length; ++i) {
                check(next(guests[i], "data").equals("finish " + i));
                check(!guests[i].hasEvents());
            }
            guests[1].close();
            check(event(a, "closed").seat == 2);
            check(!a.send("no"));
            for (int i = 0; i < guests.length; ++i)
                if (i != 1) next(guests[i], "closed");
        } finally {
            for (LanTransport b : guests) if (b != null) b.dispose();
            a.close();
        }
    }
    // Optional socket-only probe, without WebView, rendering or network transit.
    // Send synthetic input and state frames at 20 Hz. Measure the wall time to
    // collect one batch of three inputs and deliver three addressed snapshots.
    private static void probe(LanTransport.AddressChooser chooser, int port, int bytes) throws Exception {
        if (bytes < 1 || bytes > LanTransport.MAX_BYTES) throw new IllegalArgumentException();
        final int samples = 200, warmup = 20;
        char[] chars = new char[bytes];
        Arrays.fill(chars, 'x');
        final String state = new String(chars);
        final String input = state.substring(0, Math.min(96, bytes));
        long[] latency = new long[samples];
        LanTransport[] members = new LanTransport[4];
        LinkedBlockingQueue<Integer> signals = new LinkedBlockingQueue<>();
        try {
            for (int i = 0; i < members.length; ++i) {
                final int slot = i;
                members[i] = new LanTransport(() -> signals.offer(slot), chooser, port);
            }
            String code = host(members[0], members.length);
            for (int i = 1; i < members.length; ++i) connect(members[0], members[i], code);
            for (int i = 0; i < 7; ++i) check(signals.poll(5, TimeUnit.SECONDS) != null);
            long nextTick = System.nanoTime();
            for (int f = -warmup; f < samples; ++f) {
                while (System.nanoTime() < nextTick) LockSupport.parkNanos(nextTick - System.nanoTime());
                nextTick += TimeUnit.MILLISECONDS.toNanos(50);
                long start = System.nanoTime();
                for (int i = 1; i < members.length; i++) check(members[i].send(input));
                for (int i = 1; i < members.length; i++) {
                    check(signals.poll(5, TimeUnit.SECONDS) == 0);
                    check(input.equals(next(members[0], "data")));
                }
                for (int i = 1; i < members.length; i++) check(members[0].sendTo(i, state));
                for (int i = 1; i < members.length; i++) {
                    int slot = signals.poll(5, TimeUnit.SECONDS);
                    check(slot > 0 && state.equals(next(members[slot], "data")));
                }
                if (f >= 0) latency[f] = System.nanoTime() - start;
            }
            Arrays.sort(latency);
            System.out.printf(Locale.ROOT,
                "LAN JVM loopback · 4 players, 20 Hz, %d ticks, %d bytes/guest, p50 %.2f ms, p95 %.2f ms, max %.2f ms%n",
                samples, bytes, latency[samples/2] / 1e6, latency[samples * 95 / 100] / 1e6, latency[samples-1] / 1e6);
        } finally {
            for (LanTransport member : members) if (member != null) member.dispose();
        }
    }
    public static void main(String[] args) throws Exception {
        LanTransport.Local qa = new LanTransport.Local(LanTransport.privateIP("192.168.43.1"), 24);
        check(qa.accepts(LanTransport.privateIP("192.168.43.2")));
        for (String value : new String[]{"192.168.43.255", "192.168.43.0", "192.168.42.2", "192.168.43.1", "10.1.1.2", "172.16.0.1"})
            check(!qa.accepts(LanTransport.privateIP(value)));
        for (String invalid : new String[]{null, "", "host", "example.net", "127.0.0.1", "172.32.0.1", "10.0.0.300",
                                          "192.168.0.1:8080", "192.168.01.01", "::1", "10.1", "8.8.8.8"}) {
            try { LanTransport.privateIP(invalid); throw new AssertionError(invalid); }
            catch (IOException expected) {}
        }
        for (byte[] bytes : new byte[][] {
            {0,0,0,0}, {-1,-1,-1,-1}, {0,2,0,1}, {0,0,0,3,'x'}, {0,0,0,1,-1}
        }) {
            try {
                LanTransport.readFrame(new DataInputStream(new ByteArrayInputStream(bytes)));
                throw new AssertionError("Invalid frame accepted");
            } catch (IOException expected) {}
        }
        InetAddress loop = InetAddress.getByAddress(new byte[]{127,0,0,1});
        LanTransport.AddressChooser chooser = new LanTransport.AddressChooser() {
            @Override public LanTransport.Local choose(InetAddress target) { return new LanTransport.Local(loop, 8); }
            @Override public InetAddress parse(String ip) { return loop; }
        };
        int port;
        try (ServerSocket free = new ServerSocket(0, 1, loop)) { port = free.getLocalPort(); }
        LanTransport a = new LanTransport(() -> {}, chooser, port);
        LanTransport b = new LanTransport(() -> {}, chooser, port);
        try {
            check(!a.send("disconnected"));
            host(a); a.close();
            String code = host(a);
            try (Socket other = new Socket(loop, port)) {
                DataOutputStream out = new DataOutputStream(other.getOutputStream());
                out.write("UT/0.0.0/0".getBytes(StandardCharsets.US_ASCII));
                out.flush();
            }
            String wrong = (code.charAt(0) == '0' ? "1" : "0") + code.substring(1);
            check(b.start(false, "127.0.0.1", wrong));
            next(b, "closed");
            check(!a.hasEvents());
            connect(a, b, code);
            check(!a.send(null) && !a.send(""));
            char[] chars = new char[LanTransport.MAX_BYTES];
            Arrays.fill(chars, 'x');
            String limit = new String(chars);
            check(!a.send(limit + "x"));
            Arrays.fill(chars, 'ò');
            check(!a.send(new String(chars)));
            check(a.send(limit));
            check(limit.equals(next(b, "data")));
            String text = "Prima riga\nSeconda 🧟 \" + ' fine";
            for (int i=0; i<10; i++) check(b.send(text + i));
            for (int i=0; i<10; i++) check((text+i).equals(next(a, "data")));
            a.close();
            next(b, "closed"); check(!a.hasEvents() && !a.send("no"));
            connect(a, b, host(a));
            check(a.send("nuova stanza")); check("nuova stanza".equals(next(b,"data")));
            b.close(); next(a, "closed"); check(!b.hasEvents());
            for (int i=0; i<15; i++) { a.start(true, null, null); a.close(); }
            host(a); a.close(); Thread.sleep(25); check(!a.hasEvents());
            squad(a, chooser, port, 3);
            squad(a, chooser, port, 4);
            // Cancel during the lobby, then reuse the same listener immediately.
            connect(a, b, host(a, 4)); a.close(); next(b, "closed");
            connect(a, b, host(a));
        } finally { a.dispose(); b.dispose(); }
        System.out.println("OK · 2/3/4-player LAN pairing, routing, per-seat FIFO, limits, disconnect and lobby restart on loopback");
        if (args.length == 2 && args[0].equals("--probe")) probe(chooser, port, Integer.parseInt(args[1]));
    }
}

