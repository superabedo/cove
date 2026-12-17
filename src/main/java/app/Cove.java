package app;

import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@SpringBootApplication
public class Cove {
    public static void main(String[] args) {
        SpringApplication.run(Cove.class, args);
    }

    @Bean
    BCryptPasswordEncoder passwords() { return new BCryptPasswordEncoder(12); }

    static String normalize(String email) { return email.trim().toLowerCase(Locale.ROOT); }

    @Bean
    UserDetailsService users(JdbcTemplate db) {
        return input -> {
            String email = normalize(input);
            var rows = db.queryForList("select digest from members where email=?", String.class, email);
            if (rows.isEmpty()) throw new UsernameNotFoundException("Unknown account");
            return User.withUsername(email).password(rows.getFirst()).roles("USER").build();
        };
    }

    @Bean
    SecurityFilterChain security(HttpSecurity http) throws Exception {
        // Browser sends the per-session CSRF token on every state-changing request.
        return http.authorizeHttpRequests(a -> a.requestMatchers("/", "/index.html", "/error",
                "/api/session", "/api/register").permitAll().anyRequest().authenticated())
            .formLogin(f -> f.loginProcessingUrl("/api/login")
                .successHandler((r,s,user) -> s.setStatus(204))
                .failureHandler((r,s,e) -> s.setStatus(401)).permitAll())
            .logout(l -> l.logoutUrl("/api/logout").logoutSuccessHandler((r,s,u) -> s.setStatus(204)))
            .exceptionHandling(e -> e.authenticationEntryPoint((r,s,x) -> s.setStatus(401))).build();
    }
}

@RestController
@RequestMapping("/api")
class LedgerApi {
    private final JdbcTemplate db;
    private final BCryptPasswordEncoder encoder;
    LedgerApi(JdbcTemplate db, BCryptPasswordEncoder encoder) {
        this.db = db;
        this.encoder = encoder;
    }

    record Credentials(String email, String password) {}
    record Entry(UUID id, String kind, String label, String category, LocalDate date,
                 long cents, long saved, boolean monthly) {}
    record Snapshot(long revision, List<Entry> items) {}

    @GetMapping("/session")
    Map<String,String> session(Principal p, CsrfToken token) {
        return Map.of("email", p == null ? "" : p.getName(), "token", token.getToken());
    }

    @PostMapping("/register")
    @ResponseStatus(CREATED)
    void register(@RequestBody Credentials user) {
        if (user.email() == null || user.password() == null) throw new ResponseStatusException(BAD_REQUEST);
        String email = Cove.normalize(user.email());
        if (email.length() > 254 || !email.matches("[^@\\s]+@[^@\\s]+\\.[^@\\s]+")
                || user.password().length() < 12 || user.password().getBytes(StandardCharsets.UTF_8).length > 72)
            throw new ResponseStatusException(BAD_REQUEST);
        try {
            db.update("insert into members(email,digest) values(?,?)", email, encoder.encode(user.password()));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(CONFLICT);
        }
    }

    @GetMapping("/ledger")
    @Transactional
    Snapshot read(Principal p) {
        String owner = p.getName();
        long rev = db.queryForObject("select revision from members where email=? for update", Long.class, owner);
        var items = db.query("select * from entries where owner_email=? order by event_date desc, id",
            (rs,i) -> new Entry(rs.getObject("id", UUID.class), rs.getString("kind"),
                rs.getString("label"), rs.getString("category"), rs.getObject("event_date", LocalDate.class),
                rs.getLong("cents"), rs.getLong("saved"), rs.getBoolean("monthly")), owner);
        return new Snapshot(rev, items);
    }

    // Replace a bounded personal ledger atomically. A stale tab cannot overwrite a newer revision.
    @PutMapping("/ledger")
    @Transactional
    Map<String,Long> save(Principal p, @RequestBody Snapshot data) {
        if (data.items() == null || data.items().size() > 5000) throw new ResponseStatusException(BAD_REQUEST);
        Set<UUID> ids = new HashSet<>();
        Set<String> budgets = new HashSet<>();
        for (Entry x : data.items()) {
            if (x == null || x.id() == null || !ids.add(x.id()) || x.kind() == null
                    || !Set.of("income","expense","budget","goal").contains(x.kind())
                    || x.label() == null || x.label().isBlank() || x.label().length() > 90
                    || x.category() == null || x.category().isBlank() || x.category().length() > 40
                    || x.date() == null || x.date().getYear() < 1900 || x.date().getYear() > 2200
                    || x.cents() <= 0 || x.cents() > 99999999999L || x.saved() < 0 || x.saved() > x.cents()
                    || (x.saved() != 0 && !x.kind().equals("goal"))
                    || (x.kind().equals("goal") && x.monthly())
                    || (x.kind().equals("budget") && (!x.monthly() || !budgets.add(x.category()))))
                throw new ResponseStatusException(BAD_REQUEST);
        }
        String owner = p.getName();
        if (db.update("update members set revision=revision+1 where email=? and revision=?", owner, data.revision()) != 1)
            throw new ResponseStatusException(CONFLICT);
        db.update("delete from entries where owner_email=?", owner);
        if (!data.items().isEmpty()) db.batchUpdate(
            "insert into entries(owner_email,id,kind,label,category,event_date,cents,saved,monthly) values(?,?,?,?,?,?,?,?,?)",
            data.items(), 250, (s,x) -> {
                s.setString(1,owner); s.setObject(2,x.id()); s.setString(3,x.kind());
                s.setString(4,x.label()); s.setString(5,x.category()); s.setObject(6,x.date());
                s.setLong(7,x.cents()); s.setLong(8,x.saved()); s.setBoolean(9,x.monthly());
            });
        return Map.of("revision", data.revision()+1);
    }
}
