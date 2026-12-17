package app;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={"spring.datasource.url=${TEST_DB_URL:jdbc:h2:mem:tests;MODE=PostgreSQL;DB_CLOSE_DELAY=-1}"})
@AutoConfigureMockMvc
class CoveTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    String token(MockHttpSession session) throws Exception {
        var body = mvc.perform(get("/api/session").session(session)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return mapper.readTree(body).get("token").asText();
    }
    MockHttpSession account() throws Exception {
        var session = new MockHttpSession();
        String email = UUID.randomUUID()+"@example.com";
        String pass = "sample test password";
        mvc.perform(post("/api/register").session(session).header("X-CSRF-TOKEN",token(session))
                .contentType("application/json").content("{\"email\":\""+email+"\",\"password\":\""+pass+"\"}"))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/login").session(session).header("X-CSRF-TOKEN",token(session))
                .param("username",email).param("password",pass)).andExpect(status().isNoContent());
        return session;
    }
    String data = """
        {"revision":0,"items":[{"id":"b6482bc7-c04c-43ab-b761-9ae3aa954f34","kind":"expense",
        "date":"2026-01-31","label":"Rent","category":"Housing","cents":75000,"monthly":true,"saved":0}]}
        """;
    @Test void protectsReadAndWrite() throws Exception {
        mvc.perform(get("/api/ledger")).andExpect(status().isUnauthorized());
        mvc.perform(put("/api/ledger").session(account()).contentType("application/json").content(data))
            .andExpect(status().isForbidden());
    }
    @Test void isolatesUsersAndDetectsConcurrentWrites() throws Exception {
        var a = account();
        var b = account();
        mvc.perform(put("/api/ledger").session(a).header("X-CSRF-TOKEN",token(a))
            .contentType("application/json").content(data)).andExpect(status().isOk());
        mvc.perform(get("/api/ledger").session(a)).andExpect(jsonPath("$.items[0].cents").value(75000));
        mvc.perform(get("/api/ledger").session(b)).andExpect(jsonPath("$.items").isEmpty());
        mvc.perform(put("/api/ledger").session(a).header("X-CSRF-TOKEN",token(a))
            .contentType("application/json").content(data)).andExpect(status().isConflict());
    }
    @Test void rejectsInvalidMoneyWithoutAdvancingRevision() throws Exception {
        var a = account();
        for (String amount : new String[]{"-1","0","1.5"})
            mvc.perform(put("/api/ledger").session(a).header("X-CSRF-TOKEN",token(a))
                .contentType("application/json").content(data.replace("75000",amount))).andExpect(status().isBadRequest());
        mvc.perform(get("/api/ledger").session(a)).andExpect(jsonPath("$.revision").value(0));
    }
}
