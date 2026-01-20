#!/usr/bin/env node

/**
 * Performance Analysis Script
 * Provides detailed performance analysis and bottleneck identification
 */

const fs = require('fs');
const path = require('path');

class PerformanceAnalyzer {
  constructor(resultsDir) {
    this.resultsDir = resultsDir || 'results';
    this.analysis = {
      bottlenecks: [],
      recommendations: [],
      trends: {},
      systemHealth: 'unknown'
    };
  }

  async analyze() {
    console.log('🔍 Starting performance analysis...');
    
    try {
      const results = await this.loadResults();
      this.analyzeBottlenecks(results);
      this.analyzeTrends(results);
      this.assessSystemHealth(results);
      this.generateRecommendations(results);
      this.printAnalysis();
      
      return this.analysis;
    } catch (error) {
      console.error('❌ Performance analysis failed:', error.message);
      throw error;
    }
  }

  async loadResults() {
    const resultFiles = fs.readdirSync(this.resultsDir)
      .filter(file => file.endsWith('_results.json'))
      .map(file => {
        const filePath = path.join(this.resultsDir, file);
        const testName = file.replace('_results.json', '');
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return { testName, data };
      });

    console.log(`📊 Loaded ${resultFiles.length} test results`);
    return resultFiles;
  }

  analyzeBottlenecks(results) {
    console.log('🔍 Analyzing performance bottlenecks...');
    
    results.forEach(({ testName, data }) => {
      const metrics = data.metrics || {};
      
      // Response time bottlenecks
      const avgResponseTime = metrics.http_req_duration?.values?.avg || 0;
      const p95ResponseTime = metrics.http_req_duration?.values?.['p(95)'] || 0;
      const p99ResponseTime = metrics.http_req_duration?.values?.['p(99)'] || 0;
      
      if (p95ResponseTime > 5000) {
        this.analysis.bottlenecks.push({
          test: testName,
          type: 'response_time',
          severity: 'high',
          metric: 'P95 Response Time',
          value: `${p95ResponseTime.toFixed(2)}ms`,
          threshold: '5000ms',
          impact: 'User experience severely impacted'
        });
      } else if (p95ResponseTime > 2000) {
        this.analysis.bottlenecks.push({
          test: testName,
          type: 'response_time',
          severity: 'medium',
          metric: 'P95 Response Time',
          value: `${p95ResponseTime.toFixed(2)}ms`,
          threshold: '2000ms',
          impact: 'User experience degraded'
        });
      }

      // Throughput bottlenecks
      const requestRate = metrics.http_reqs?.values?.rate || 0;
      if (requestRate < 10) {
        this.analysis.bottlenecks.push({
          test: testName,
          type: 'throughput',
          severity: 'medium',
          metric: 'Request Rate',
          value: `${requestRate.toFixed(2)} RPS`,
          threshold: '10 RPS',
          impact: 'System cannot handle expected load'
        });
      }

      // Error rate bottlenecks
      const errorRate = metrics.http_req_failed?.values?.rate || 0;
      if (errorRate > 0.1) {
        this.analysis.bottlenecks.push({
          test: testName,
          type: 'reliability',
          severity: 'high',
          metric: 'Error Rate',
          value: `${(errorRate * 100).toFixed(2)}%`,
          threshold: '10%',
          impact: 'High failure rate affecting reliability'
        });
      } else if (errorRate > 0.05) {
        this.analysis.bottlenecks.push({
          test: testName,
          type: 'reliability',
          severity: 'medium',
          metric: 'Error Rate',
          value: `${(errorRate * 100).toFixed(2)}%`,
          threshold: '5%',
          impact: 'Elevated failure rate'
        });
      }

      // Response time variability
      const variability = p99ResponseTime > 0 ? (p99ResponseTime - avgResponseTime) / avgResponseTime : 0;
      if (variability > 2) {
        this.analysis.bottlenecks.push({
          test: testName,
          type: 'consistency',
          severity: 'medium',
          metric: 'Response Time Variability',
          value: `${(variability * 100).toFixed(1)}%`,
          threshold: '200%',
          impact: 'Inconsistent performance, possible resource contention'
        });
      }
    });
  }

  analyzeTrends(results) {
    console.log('📈 Analyzing performance trends...');
    
    // Analyze trends across different test types
    const testTypes = {
      auth: results.filter(r => r.testName.includes('auth')),
      project: results.filter(r => r.testName.includes('project')),
      dashboard: results.filter(r => r.testName.includes('dashboard')),
      report: results.filter(r => r.testName.includes('report')),
      stress: results.filter(r => r.testName.includes('stress')),
      spike: results.filter(r => r.testName.includes('spike'))
    };

    Object.entries(testTypes).forEach(([type, tests]) => {
      if (tests.length === 0) return;

      const avgResponseTimes = tests.map(t => 
        t.data.metrics?.http_req_duration?.values?.avg || 0
      );
      const errorRates = tests.map(t => 
        t.data.metrics?.http_req_failed?.values?.rate || 0
      );

      this.analysis.trends[type] = {
        avgResponseTime: avgResponseTimes.reduce((a, b) => a + b, 0) / avgResponseTimes.length,
        avgErrorRate: errorRates.reduce((a, b) => a + b, 0) / errorRates.length,
        testCount: tests.length
      };
    });
  }

  assessSystemHealth(results) {
    console.log('🏥 Assessing overall system health...');
    
    const totalBottlenecks = this.analysis.bottlenecks.length;
    const highSeverityBottlenecks = this.analysis.bottlenecks.filter(b => b.severity === 'high').length;
    
    // Calculate overall health score
    let healthScore = 100;
    
    // Deduct points for bottlenecks
    healthScore -= highSeverityBottlenecks * 20;
    healthScore -= (totalBottlenecks - highSeverityBottlenecks) * 10;
    
    // Assess based on average performance across all tests
    const allResponseTimes = results.map(r => 
      r.data.metrics?.http_req_duration?.values?.['p(95)'] || 0
    );
    const allErrorRates = results.map(r => 
      r.data.metrics?.http_req_failed?.values?.rate || 0
    );
    
    const avgP95ResponseTime = allResponseTimes.reduce((a, b) => a + b, 0) / allResponseTimes.length;
    const avgErrorRate = allErrorRates.reduce((a, b) => a + b, 0) / allErrorRates.length;
    
    // Additional deductions based on overall performance
    if (avgP95ResponseTime > 5000) healthScore -= 30;
    else if (avgP95ResponseTime > 2000) healthScore -= 15;
    
    if (avgErrorRate > 0.1) healthScore -= 25;
    else if (avgErrorRate > 0.05) healthScore -= 10;
    
    // Determine health status
    if (healthScore >= 90) {
      this.analysis.systemHealth = 'excellent';
    } else if (healthScore >= 75) {
      this.analysis.systemHealth = 'good';
    } else if (healthScore >= 60) {
      this.analysis.systemHealth = 'fair';
    } else if (healthScore >= 40) {
      this.analysis.systemHealth = 'poor';
    } else {
      this.analysis.systemHealth = 'critical';
    }
    
    this.analysis.healthScore = Math.max(0, healthScore);
  }

  generateRecommendations(results) {
    console.log('💡 Generating performance recommendations...');
    
    // Recommendations based on bottlenecks
    const bottleneckTypes = [...new Set(this.analysis.bottlenecks.map(b => b.type))];
    
    if (bottleneckTypes.includes('response_time')) {
      this.analysis.recommendations.push({
        category: 'Performance Optimization',
        priority: 'high',
        title: 'Optimize Response Times',
        description: 'High response times detected. Consider implementing caching, optimizing database queries, or scaling horizontally.',
        actions: [
          'Implement Redis caching for frequently accessed data',
          'Optimize database queries and add appropriate indexes',
          'Consider horizontal scaling of slow services',
          'Review and optimize API endpoint implementations'
        ]
      });
    }

    if (bottleneckTypes.includes('throughput')) {
      this.analysis.recommendations.push({
        category: 'Capacity Planning',
        priority: 'high',
        title: 'Increase System Throughput',
        description: 'Low throughput detected. System may not handle expected production load.',
        actions: [
          'Scale up critical services horizontally',
          'Optimize resource allocation (CPU, memory)',
          'Implement connection pooling',
          'Consider load balancing improvements'
        ]
      });
    }

    if (bottleneckTypes.includes('reliability')) {
      this.analysis.recommendations.push({
        category: 'Reliability',
        priority: 'critical',
        title: 'Reduce Error Rates',
        description: 'High error rates detected. This will significantly impact user experience.',
        actions: [
          'Investigate and fix root causes of errors',
          'Implement better error handling and retry logic',
          'Add circuit breakers for external dependencies',
          'Improve input validation and sanitization'
        ]
      });
    }

    if (bottleneckTypes.includes('consistency')) {
      this.analysis.recommendations.push({
        category: 'Stability',
        priority: 'medium',
        title: 'Improve Performance Consistency',
        description: 'High response time variability suggests resource contention or inefficient resource usage.',
        actions: [
          'Investigate resource contention issues',
          'Optimize garbage collection settings',
          'Review and optimize resource allocation',
          'Implement better request queuing strategies'
        ]
      });
    }

    // Service-specific recommendations
    const serviceRecommendations = this.generateServiceSpecificRecommendations(results);
    this.analysis.recommendations.push(...serviceRecommendations);

    // Infrastructure recommendations
    const infraRecommendations = this.generateInfrastructureRecommendations();
    this.analysis.recommendations.push(...infraRecommendations);
  }

  generateServiceSpecificRecommendations(results) {
    const recommendations = [];
    
    // Auth service recommendations
    const authTests = results.filter(r => r.testName.includes('auth'));
    if (authTests.length > 0) {
      const authPerformance = authTests[0].data.metrics?.http_req_duration?.values?.avg || 0;
      if (authPerformance > 1000) {
        recommendations.push({
          category: 'Auth Service',
          priority: 'high',
          title: 'Optimize Authentication Performance',
          description: 'Authentication service showing slow response times.',
          actions: [
            'Optimize JWT token generation and validation',
            'Implement token caching',
            'Review password hashing algorithms',
            'Consider session management optimization'
          ]
        });
      }
    }

    // Dashboard service recommendations
    const dashboardTests = results.filter(r => r.testName.includes('dashboard'));
    if (dashboardTests.length > 0) {
      const dashboardPerformance = dashboardTests[0].data.metrics?.http_req_duration?.values?.avg || 0;
      if (dashboardPerformance > 2000) {
        recommendations.push({
          category: 'Dashboard Service',
          priority: 'medium',
          title: 'Optimize Dashboard Data Aggregation',
          description: 'Dashboard loading times are slow, affecting user experience.',
          actions: [
            'Implement dashboard data caching',
            'Optimize data aggregation queries',
            'Consider pre-computed dashboard metrics',
            'Implement lazy loading for dashboard components'
          ]
        });
      }
    }

    // Report service recommendations
    const reportTests = results.filter(r => r.testName.includes('report'));
    if (reportTests.length > 0) {
      const reportPerformance = reportTests[0].data.metrics?.http_req_duration?.values?.avg || 0;
      if (reportPerformance > 10000) {
        recommendations.push({
          category: 'Report Service',
          priority: 'medium',
          title: 'Optimize Report Generation',
          description: 'Report generation is taking too long.',
          actions: [
            'Implement asynchronous report generation',
            'Add report generation queue',
            'Optimize report templates',
            'Consider report caching for common requests'
          ]
        });
      }
    }

    return recommendations;
  }

  generateInfrastructureRecommendations() {
    const recommendations = [];
    
    // General infrastructure recommendations based on system health
    if (this.analysis.systemHealth === 'poor' || this.analysis.systemHealth === 'critical') {
      recommendations.push({
        category: 'Infrastructure',
        priority: 'critical',
        title: 'Infrastructure Scaling Required',
        description: 'System performance is below acceptable levels. Infrastructure scaling is needed.',
        actions: [
          'Increase CPU and memory allocation for services',
          'Implement horizontal pod autoscaling',
          'Review and optimize database configuration',
          'Consider upgrading to higher-performance infrastructure'
        ]
      });
    }

    // Database recommendations
    const highResponseTimeBottlenecks = this.analysis.bottlenecks.filter(
      b => b.type === 'response_time' && b.severity === 'high'
    );
    
    if (highResponseTimeBottlenecks.length > 2) {
      recommendations.push({
        category: 'Database',
        priority: 'high',
        title: 'Database Performance Optimization',
        description: 'Multiple services showing high response times, likely database-related.',
        actions: [
          'Analyze and optimize slow database queries',
          'Add appropriate database indexes',
          'Consider database connection pooling',
          'Implement database read replicas for read-heavy operations'
        ]
      });
    }

    // Monitoring recommendations
    recommendations.push({
      category: 'Monitoring',
      priority: 'medium',
      title: 'Enhanced Performance Monitoring',
      description: 'Implement comprehensive monitoring to track performance trends.',
      actions: [
        'Set up detailed application performance monitoring (APM)',
        'Implement custom metrics for business-critical operations',
        'Create performance dashboards and alerts',
        'Establish performance baselines and SLAs'
      ]
    });

    return recommendations;
  }

  printAnalysis() {
    console.log('\n🎯 PERFORMANCE ANALYSIS REPORT');
    console.log('================================');
    
    // System Health
    const healthEmoji = {
      excellent: '🟢',
      good: '🟡',
      fair: '🟠',
      poor: '🔴',
      critical: '💀'
    };
    
    console.log(`\n${healthEmoji[this.analysis.systemHealth]} System Health: ${this.analysis.systemHealth.toUpperCase()}`);
    console.log(`📊 Health Score: ${this.analysis.healthScore}/100`);
    
    // Bottlenecks
    if (this.analysis.bottlenecks.length > 0) {
      console.log('\n🚨 PERFORMANCE BOTTLENECKS:');
      this.analysis.bottlenecks.forEach((bottleneck, index) => {
        const severityEmoji = bottleneck.severity === 'high' ? '🔴' : '🟡';
        console.log(`${severityEmoji} ${index + 1}. ${bottleneck.test} - ${bottleneck.metric}`);
        console.log(`   Value: ${bottleneck.value} (Threshold: ${bottleneck.threshold})`);
        console.log(`   Impact: ${bottleneck.impact}`);
      });
    } else {
      console.log('\n✅ No significant performance bottlenecks detected');
    }
    
    // Trends
    console.log('\n📈 PERFORMANCE TRENDS:');
    Object.entries(this.analysis.trends).forEach(([type, trend]) => {
      console.log(`${type.toUpperCase()}:`);
      console.log(`  Average Response Time: ${trend.avgResponseTime.toFixed(2)}ms`);
      console.log(`  Average Error Rate: ${(trend.avgErrorRate * 100).toFixed(2)}%`);
    });
    
    // Top Recommendations
    if (this.analysis.recommendations.length > 0) {
      console.log('\n💡 TOP RECOMMENDATIONS:');
      const topRecommendations = this.analysis.recommendations
        .sort((a, b) => {
          const priorityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
          return priorityOrder[b.priority] - priorityOrder[a.priority];
        })
        .slice(0, 5);
      
      topRecommendations.forEach((rec, index) => {
        const priorityEmoji = {
          critical: '🚨',
          high: '🔴',
          medium: '🟡',
          low: '🟢'
        };
        
        console.log(`${priorityEmoji[rec.priority]} ${index + 1}. ${rec.title}`);
        console.log(`   Category: ${rec.category}`);
        console.log(`   ${rec.description}`);
      });
    }
    
    console.log('\n📋 For detailed recommendations and action items, check the full analysis report.');
  }

  saveAnalysis(outputFile) {
    const analysisData = {
      timestamp: new Date().toISOString(),
      analysis: this.analysis,
      summary: {
        systemHealth: this.analysis.systemHealth,
        healthScore: this.analysis.healthScore,
        totalBottlenecks: this.analysis.bottlenecks.length,
        highSeverityBottlenecks: this.analysis.bottlenecks.filter(b => b.severity === 'high').length,
        totalRecommendations: this.analysis.recommendations.length
      }
    };

    fs.writeFileSync(outputFile, JSON.stringify(analysisData, null, 2));
    console.log(`💾 Performance analysis saved to: ${outputFile}`);
  }
}

// CLI usage
if (require.main === module) {
  const resultsDir = process.argv[2] || 'results';
  const outputFile = process.argv[3] || path.join(resultsDir, 'performance_analysis.json');
  
  const analyzer = new PerformanceAnalyzer(resultsDir);
  analyzer.analyze()
    .then(() => {
      analyzer.saveAnalysis(outputFile);
      console.log('\n✅ Performance analysis completed successfully');
    })
    .catch(error => {
      console.error('❌ Performance analysis failed:', error);
      process.exit(1);
    });
}

module.exports = PerformanceAnalyzer;