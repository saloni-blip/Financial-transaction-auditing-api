package com.financial.audit.controller;

import com.financial.audit.model.AuditLog;
import com.financial.audit.model.Transaction;
import com.financial.audit.service.TransactionService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/transactions")
@CrossOrigin
public class TransactionController {

    @Autowired
    private TransactionService transactionService;

    @PostMapping
    public ResponseEntity<Transaction> submitTransaction(@RequestBody Transaction transaction) {
        Transaction processed = transactionService.processTransaction(transaction);
        return ResponseEntity.ok(processed);
    }

    @GetMapping
    public ResponseEntity<List<Transaction>> getAllTransactions() {
        List<Transaction> transactions = transactionService.getAllTransactions();
        return ResponseEntity.ok(transactions);
    }

    @GetMapping("/{transactionId}")
    public ResponseEntity<Transaction> getTransactionById(@PathVariable String transactionId) {
        Optional<Transaction> transaction = transactionService.getTransactionById(transactionId);
        return transaction.map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @GetMapping("/{transactionId}/audit-logs")
    public ResponseEntity<List<AuditLog>> getAuditLogs(@PathVariable String transactionId) {
        List<AuditLog> logs = transactionService.getAuditLogsForTransaction(transactionId);
        return ResponseEntity.ok(logs);
    }
}
