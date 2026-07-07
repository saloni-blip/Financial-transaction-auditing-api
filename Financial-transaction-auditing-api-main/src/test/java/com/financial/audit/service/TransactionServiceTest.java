package com.financial.audit.service;

import com.financial.audit.model.AuditLog;
import com.financial.audit.model.Transaction;
import com.financial.audit.repository.AuditLogRepository;
import com.financial.audit.repository.TransactionRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class TransactionServiceTest {

    @Mock
    private TransactionRepository transactionRepository;

    @Mock
    private AuditLogRepository auditLogRepository;

    @Mock
    private AuditSparkService auditSparkService;

    @InjectMocks
    private TransactionService transactionService;

    @Test
    public void testProcessTransaction_LowRisk() {
        Transaction tx = Transaction.builder()
                .sender("Alice")
                .receiver("Bob")
                .amount(100.0)
                .build();

        List<Transaction> history = new ArrayList<>();
        when(transactionRepository.findAll()).thenReturn(history);
        when(auditSparkService.analyzeTransactionRisk(any(Transaction.class), anyList())).thenReturn(0.1);
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Transaction result = transactionService.processTransaction(tx);

        assertNotNull(result);
        assertEquals(0.1, result.getRiskScore());
        assertEquals("PASSED", result.getStatus());
        verify(auditLogRepository, times(1)).save(any(AuditLog.class));
        verify(transactionRepository, times(1)).save(any(Transaction.class));
    }

    @Test
    public void testProcessTransaction_HighRisk() {
        Transaction tx = Transaction.builder()
                .sender("Alice")
                .receiver("Bob")
                .amount(20000.0)
                .build();

        List<Transaction> history = new ArrayList<>();
        when(transactionRepository.findAll()).thenReturn(history);
        when(auditSparkService.analyzeTransactionRisk(any(Transaction.class), anyList())).thenReturn(0.85);
        when(transactionRepository.save(any(Transaction.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Transaction result = transactionService.processTransaction(tx);

        assertNotNull(result);
        assertEquals(0.85, result.getRiskScore());
        assertEquals("FLAGGED_FOR_REVIEW", result.getStatus());
        verify(auditLogRepository, times(1)).save(any(AuditLog.class));
        verify(transactionRepository, times(1)).save(any(Transaction.class));
    }
}
