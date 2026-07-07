package com.financial.audit.service;

import com.financial.audit.model.AuditLog;
import com.financial.audit.model.Transaction;
import com.financial.audit.repository.AuditLogRepository;
import com.financial.audit.repository.TransactionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class TransactionService {

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private AuditSparkService auditSparkService;

    @Transactional
    public Transaction processTransaction(Transaction transaction) {
        if (transaction.getTransactionId() == null || transaction.getTransactionId().isEmpty()) {
            transaction.setTransactionId(UUID.randomUUID().toString());
        }

        if (transaction.getTimestamp() == null) {
            transaction.setTimestamp(LocalDateTime.now());
        }

        // Get all transactions in DB to compile a history feed for Spark session processing
        List<Transaction> history = transactionRepository.findAll();

        // Perform Spark Anomaly/Risk Analysis
        double riskScore = auditSparkService.analyzeTransactionRisk(transaction, history);
        transaction.setRiskScore(riskScore);

        String auditStatus = "PASSED";
        String flaggedReason = null;

        if (riskScore >= 0.70) {
            auditStatus = "FLAGGED_FOR_REVIEW";
            flaggedReason = "Risk score " + riskScore + " exceeds threshold. Suspected high volume/frequency violation.";
        }

        transaction.setStatus(auditStatus);

        // Save transaction log
        Transaction savedTx = transactionRepository.save(transaction);

        // Create Compliance Audit entry
        AuditLog auditLog = AuditLog.builder()
                .transactionId(savedTx.getTransactionId())
                .auditTimestamp(LocalDateTime.now())
                .status(auditStatus)
                .flaggedReason(flaggedReason)
                .auditedBy("SparkAutomatedSurveillance")
                .build();
        
        auditLogRepository.save(auditLog);

        return savedTx;
    }

    public List<Transaction> getAllTransactions() {
        return transactionRepository.findAll();
    }

    public Optional<Transaction> getTransactionById(String transactionId) {
        return transactionRepository.findByTransactionId(transactionId);
    }

    public List<AuditLog> getAuditLogsForTransaction(String transactionId) {
        return auditLogRepository.findByTransactionId(transactionId);
    }
}
